"""Server-Sent Events streams — FE-GAP-050.

Single endpoint `GET /events/ingestion` exposes ingestion progress/state events
captured on the Redis pubsub channel `metaomix:events:ingestion`. The
`IngestionService` and Celery tasks publish events; this route forwards them
to the browser as SSE.

Reconnect logic lives client-side (see `apps/web/lib/sse.ts`). The route
emits a heartbeat every 15s so intermediate proxies don't drop the connection.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

from fastapi import APIRouter, Request
from fastapi.responses import StreamingResponse
from redis.asyncio import Redis

from app.config import settings

router = APIRouter(prefix="/events", tags=["events"])

INGESTION_CHANNEL = "metaomix:events:ingestion"
HEARTBEAT_INTERVAL_SECONDS = 15.0


async def _stream_ingestion(request: Request) -> AsyncGenerator[bytes, None]:
    redis = Redis.from_url(str(settings.redis_url), decode_responses=True)
    pubsub = redis.pubsub()
    await pubsub.subscribe(INGESTION_CHANNEL)
    try:
        # Tell the client the connection is open so they can stop showing the
        # spinner and switch to live mode.
        opened = json.dumps(
            {"event": "open", "timestamp": datetime.now(UTC).isoformat()}
        )
        yield f"event: open\ndata: {opened}\n\n".encode()

        while True:
            if await request.is_disconnected():
                return
            try:
                msg = await asyncio.wait_for(
                    pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0),
                    timeout=HEARTBEAT_INTERVAL_SECONDS,
                )
            except TimeoutError:
                # Heartbeat keeps proxies happy.
                yield b": ping\n\n"
                continue
            if msg is None:
                yield b": ping\n\n"
                continue
            data = msg.get("data")
            if not data:
                continue
            if isinstance(data, bytes):
                data = data.decode("utf-8", errors="replace")
            yield f"event: ingestion\ndata: {data}\n\n".encode()
    finally:
        with contextlib.suppress(Exception):
            await pubsub.unsubscribe(INGESTION_CHANNEL)
        with contextlib.suppress(Exception):
            await pubsub.close()
        with contextlib.suppress(Exception):
            await redis.aclose()


@router.get("/ingestion")
async def ingestion_stream(request: Request) -> StreamingResponse:
    return StreamingResponse(
        _stream_ingestion(request),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
