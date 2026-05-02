from __future__ import annotations

from typing import TYPE_CHECKING

import structlog
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse

from app.config import settings

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable

    from starlette.requests import Request
    from starlette.responses import Response

logger = structlog.get_logger("metaomix.api_key")

PUBLIC_PATHS: frozenset[str] = frozenset(
    {
        "/",
        "/api/v1/health",
        "/api/v1/health/providers",
        "/openapi.json",
        "/docs",
        "/redoc",
        "/metrics",
    }
)


def _path_is_public(path: str) -> bool:
    if path in PUBLIC_PATHS:
        return True
    return path.startswith(("/docs", "/redoc"))


class ApiKeyMiddleware(BaseHTTPMiddleware):
    """Optional X-API-Key gate for multi-user deployments.

    Activated only when `settings.enable_auth=True`. Compares the incoming
    `X-API-Key` header against `settings.api_keys` (comma-separated list in
    env). Localhost / loopback access bypasses the check so the local-first
    workflow keeps working.

    When `enable_auth=False` (the default), the middleware is a no-op and
    every request passes through.
    """

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        if not settings.enable_auth:
            return await call_next(request)
        if _path_is_public(request.url.path):
            return await call_next(request)
        client = request.client.host if request.client else ""
        if client in {"127.0.0.1", "::1", "localhost"}:
            return await call_next(request)
        provided = request.headers.get("x-api-key", "").strip()
        configured = {k.strip() for k in (settings.api_keys or "").split(",") if k.strip()}
        if not configured:
            logger.warning("api_key_required_but_unconfigured", path=request.url.path)
            return JSONResponse(
                status_code=503,
                content={
                    "error": {
                        "code": "api_key_unconfigured",
                        "message": (
                            "ENABLE_AUTH=true but no API_KEYS configured. "
                            "Set API_KEYS env var (comma-separated)."
                        ),
                    }
                },
            )
        if provided not in configured:
            return JSONResponse(
                status_code=401,
                content={
                    "error": {
                        "code": "invalid_api_key",
                        "message": "Missing or invalid X-API-Key header.",
                    }
                },
            )
        return await call_next(request)
