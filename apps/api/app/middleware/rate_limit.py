from __future__ import annotations

from collections.abc import Callable
from functools import wraps
from typing import Any

from fastapi import Request

from app.config import settings
from app.observability.metrics import rate_limit_rejections_total


def endpoint_rate_limit(spec: str) -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    """Per-endpoint slowapi limiter with Prometheus rejection counter.

    Usage::

        ingest_limit = endpoint_rate_limit("5/minute")

        @router.post("/ingest")
        @ingest_limit
        async def ingest(request: Request, payload: ...):  # request is required
            ...

    The decorator delegates to `app.state.limiter` (a `slowapi.Limiter` set
    up in `main.create_app`). The limit is **skipped in test mode** so unit
    tests do not need shared Redis. Rejected calls bump the
    `metaomix_rate_limit_rejections_total{endpoint=...}` counter.
    """

    def decorator(func: Callable[..., Any]) -> Callable[..., Any]:
        from app.limiter import limiter  # noqa: PLC0415

        wrapped_inner = limiter.limit(spec)(func)

        @wraps(func)
        async def wrapper(*args: Any, **kwargs: Any) -> Any:
            request: Request | None = kwargs.get("request")
            if request is None:
                for arg in args:
                    if isinstance(arg, Request):
                        request = arg
                        break
            if settings.env == "test":
                return await func(*args, **kwargs)
            try:
                return await wrapped_inner(*args, **kwargs)
            except Exception as exc:
                if exc.__class__.__name__ == "RateLimitExceeded":
                    endpoint = (
                        getattr(request.url, "path", "unknown") if request else "unknown"
                    )
                    rate_limit_rejections_total.labels(endpoint=endpoint).inc()
                raise

        return wrapper

    return decorator
