"""Hash-keyed embedding cache backed by Redis.

* Key:   `metaomix:emb:{model}:{sha1(text)}`
* Value: little-endian float32 byte string (each embedding is one entry).
* TTL:   30 days by default.

The cache is checked **before** delegating to a provider; embeddings that
hit are returned in the original input order, and only cache misses are
forwarded. The savings are most pronounced for re-embedding flows
(`BE-AI-011`) and re-runs across BYOK provider switches.
"""

from __future__ import annotations

import asyncio
import hashlib
import struct
from dataclasses import dataclass
from typing import TYPE_CHECKING

import structlog

from app.config import settings
from app.observability.metrics import embedding_cache_events_total

if TYPE_CHECKING:
    import redis.asyncio as redis_async

logger = structlog.get_logger("metaomix.ai.embedding_cache")

DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 30  # 30 days


@dataclass(slots=True)
class CacheStats:
    hits: int = 0
    misses: int = 0


def text_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()  # noqa: S324 — non-cryptographic key


def _encode_vector(vec: list[float]) -> bytes:
    return struct.pack(f"<{len(vec)}f", *vec)


def _decode_vector(blob: bytes) -> list[float]:
    n = len(blob) // 4
    return list(struct.unpack(f"<{n}f", blob))


class EmbeddingCache:
    """Async wrapper over `redis.asyncio` for embedding storage."""

    def __init__(
        self,
        *,
        url: str | None = None,
        ttl_seconds: int = DEFAULT_TTL_SECONDS,
    ) -> None:
        self._url = url or str(settings.redis_url)
        self._ttl = ttl_seconds
        self._client: redis_async.Redis | None = None
        self._lock = asyncio.Lock()

    async def _get_client(self) -> redis_async.Redis:
        if self._client is not None:
            return self._client
        async with self._lock:
            if self._client is None:
                import redis.asyncio as redis_async  # noqa: PLC0415

                # `decode_responses=False` keeps values as raw `bytes` so we
                # can pack/unpack float32 vectors with `struct`. `encoding`
                # is intentionally omitted — passing `None` raises a TypeError
                # in redis-py ≥ 5.
                self._client = redis_async.from_url(self._url, decode_responses=False)
        return self._client

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    @staticmethod
    def _key(model: str, text: str) -> str:
        return f"metaomix:emb:{model}:{text_hash(text)}"

    async def get_many(
        self, model: str, texts: list[str]
    ) -> tuple[list[list[float] | None], CacheStats]:
        if not texts:
            return [], CacheStats()
        client = await self._get_client()
        keys = [self._key(model, t) for t in texts]
        try:
            blobs = await client.mget(keys)
        except Exception as exc:  # noqa: BLE001
            logger.warning("embedding_cache_mget_failed", error=str(exc))
            return [None] * len(texts), CacheStats(misses=len(texts))
        out: list[list[float] | None] = []
        stats = CacheStats()
        for blob in blobs:
            if blob:
                out.append(_decode_vector(blob))
                stats.hits += 1
                embedding_cache_events_total.labels(event="hit").inc()
            else:
                out.append(None)
                stats.misses += 1
                embedding_cache_events_total.labels(event="miss").inc()
        return out, stats

    async def set_many(
        self,
        model: str,
        pairs: list[tuple[str, list[float]]],
    ) -> int:
        if not pairs:
            return 0
        client = await self._get_client()
        try:
            pipe = client.pipeline()
            for text, vec in pairs:
                pipe.set(self._key(model, text), _encode_vector(vec), ex=self._ttl)
            results = await pipe.execute()
        except Exception as exc:  # noqa: BLE001
            logger.warning("embedding_cache_set_failed", error=str(exc))
            return 0
        return sum(1 for r in results if r)


_singleton: EmbeddingCache | None = None
_singleton_lock = asyncio.Lock()


async def get_embedding_cache() -> EmbeddingCache:
    global _singleton
    if _singleton is not None:
        return _singleton
    async with _singleton_lock:
        if _singleton is None:
            _singleton = EmbeddingCache()
    return _singleton
