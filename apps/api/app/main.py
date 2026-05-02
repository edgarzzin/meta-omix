from __future__ import annotations

from contextlib import asynccontextmanager
from typing import TYPE_CHECKING

import structlog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import ORJSONResponse
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app import __version__
from app.config import settings
from app.errors import AppError
from app.limiter import limiter
from app.logging import configure_logging, get_logger
from app.middleware.api_key import ApiKeyMiddleware
from app.middleware.error_handler import install_error_handlers
from app.middleware.request_id import RequestIdMiddleware
from app.observability.metrics import setup_metrics
from app.observability.tracing import setup_tracing
from app.routes import api_router

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    log = get_logger("metaomix.startup")
    log.info(
        "starting",
        version=__version__,
        env=settings.env,
        embeddings_backend=settings.embeddings_backend,
        ollama_url=settings.ollama_base_url,
    )

    if settings.enable_telemetry:
        setup_tracing(app)

    from app.ai.providers.registry import provider_registry
    from app.db.session import db_engine
    from app.settings_store.master_key import MasterKeyManager

    await provider_registry.initialize()
    await MasterKeyManager.get_instance().ensure_ready()
    log.info("startup_complete")

    try:
        yield
    finally:
        log.info("shutdown_initiated")
        await db_engine.dispose()
        await provider_registry.shutdown()
        log.info("shutdown_complete")


def create_app() -> FastAPI:
    app = FastAPI(
        title="METAOMIX API",
        version=__version__,
        description=(
            "Local-first AI platform for discovering underexplored biological datasets. "
            "100% runs on your machine. BYOK opt-in for cloud providers."
        ),
        default_response_class=ORJSONResponse,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )
    app.state.limiter = limiter

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(GZipMiddleware, minimum_size=1000)
    app.add_middleware(RequestIdMiddleware)
    app.add_middleware(ApiKeyMiddleware)
    app.add_middleware(SlowAPIMiddleware)

    setup_metrics(app)

    install_error_handlers(app)

    @app.exception_handler(RateLimitExceeded)
    async def rate_limit_handler(_request: Request, exc: RateLimitExceeded) -> ORJSONResponse:
        return ORJSONResponse(
            status_code=429,
            content={"error": {"code": "rate_limit_exceeded", "message": str(exc.detail)}},
        )

    @app.exception_handler(AppError)
    async def app_error_handler(request: Request, exc: AppError) -> ORJSONResponse:
        log = structlog.get_logger("metaomix.error")
        log.warning(
            "app_error",
            code=exc.code,
            message=exc.message,
            path=request.url.path,
        )
        return ORJSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                }
            },
        )

    app.include_router(api_router, prefix="/api/v1")

    @app.get("/", include_in_schema=False)
    async def root() -> dict[str, str]:
        return {
            "name": settings.app_name,
            "version": __version__,
            "docs": "/docs",
        }

    return app


app = create_app()
