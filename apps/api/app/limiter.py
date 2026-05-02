"""Shared `slowapi.Limiter` instance.

Lives in its own module so route decorators can import it without
triggering the circular import `routes → main → routes`.
"""

from __future__ import annotations

from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

from app.config import settings


def _is_loopback(request: Request) -> bool:
    addr = get_remote_address(request) or ""
    return addr in {"127.0.0.1", "::1", "localhost"} or addr.startswith("172.")


def _key_func(request: Request) -> str:
    if _is_loopback(request):
        return "exempt"
    return get_remote_address(request) or "unknown"


_DEFAULT_LIMITS: list[str] = (
    []
    if settings.is_dev or not settings.enable_multi_user
    else [f"{settings.rate_limit_per_minute}/minute"]
)

limiter = Limiter(key_func=_key_func, default_limits=_DEFAULT_LIMITS)
