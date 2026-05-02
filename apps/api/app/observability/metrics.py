from __future__ import annotations

from typing import TYPE_CHECKING

from prometheus_client import Counter, Gauge, Histogram, generate_latest
from prometheus_client.core import CollectorRegistry
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable

    from fastapi import FastAPI
    from starlette.requests import Request

registry = CollectorRegistry()

http_requests_total = Counter(
    "metaomix_http_requests_total",
    "HTTP requests by method, path, status",
    labelnames=("method", "path", "status"),
    registry=registry,
)
http_request_duration_seconds = Histogram(
    "metaomix_http_request_duration_seconds",
    "HTTP request duration",
    labelnames=("method", "path"),
    buckets=(0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0),
    registry=registry,
)
ai_provider_calls_total = Counter(
    "metaomix_ai_provider_calls_total",
    "AI provider invocations",
    labelnames=("provider", "task", "status"),
    registry=registry,
)
ai_provider_latency_seconds = Histogram(
    "metaomix_ai_provider_latency_seconds",
    "AI provider latency",
    labelnames=("provider", "task"),
    registry=registry,
)
ingestion_records_total = Counter(
    "metaomix_ingestion_records_total",
    "Records ingested",
    labelnames=("source", "kind", "status"),
    registry=registry,
)
rate_limit_rejections_total = Counter(
    "metaomix_rate_limit_rejections_total",
    "Requests rejected by per-endpoint slowapi limits",
    labelnames=("endpoint",),
    registry=registry,
)
circuit_breaker_state = Gauge(
    "metaomix_circuit_breaker_open",
    "1 when source breaker is open, 0 otherwise",
    labelnames=("source",),
    registry=registry,
)
embedding_cache_events_total = Counter(
    "metaomix_embedding_cache_events_total",
    "Embedding cache hits/misses",
    labelnames=("event",),
    registry=registry,
)


class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        path = request.scope.get("route").path if request.scope.get("route") else request.url.path
        method = request.method
        with http_request_duration_seconds.labels(method=method, path=path).time():
            response = await call_next(request)
        http_requests_total.labels(method=method, path=path, status=str(response.status_code)).inc()
        return response


def setup_metrics(app: FastAPI) -> None:
    app.add_middleware(MetricsMiddleware)

    @app.get("/metrics", include_in_schema=False)
    async def metrics_endpoint() -> Response:
        return Response(content=generate_latest(registry), media_type="text/plain; version=0.0.4")
