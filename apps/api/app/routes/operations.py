"""Operations endpoints — FE-GAP-051 (AI metrics) + FE-GAP-052 (Flower health).

`GET /operations/ai/metrics` aggregates Prometheus counters/histograms exported
by the API itself: chat call totals, success rate, latency P95, fallback usage,
embedding cache hit rate. The values are scraped from the in-process Prometheus
registry — no extra round-trip to Prometheus is needed.

`GET /health/flower` checks whether Flower (the Celery monitoring UI) is
reachable so the `/operations/jobs` page can decide between iframe-embed and
graceful fallback.
"""

from __future__ import annotations

from typing import Any

import httpx
from fastapi import APIRouter
from prometheus_client import REGISTRY

from app.config import settings
from app.schemas.common import ApiModel

router = APIRouter(tags=["operations"])


class AiMetricsOut(ApiModel):
    chat_calls_24h: int
    chat_success_rate: float | None
    chat_latency_p95_ms: float | None
    fallback_rate: float | None
    embedding_cache_hit_rate: float | None
    by_provider: dict[str, dict[str, float]]


def _collect_sample(metric_name: str) -> dict[tuple[str, ...], float]:
    out: dict[tuple[str, ...], float] = {}
    for fam in REGISTRY.collect():
        for sample in fam.samples:
            if sample.name != metric_name:
                continue
            key = tuple(f"{k}={v}" for k, v in sorted(sample.labels.items()))
            out[key] = float(sample.value)
    return out


def _label_value(key: tuple[str, ...], label: str) -> str | None:
    prefix = f"{label}="
    for entry in key:
        if entry.startswith(prefix):
            return entry[len(prefix) :]
    return None


def _percentile_from_buckets(buckets: dict[float, float], total: float, p: float) -> float | None:
    if total <= 0:
        return None
    target = p * total
    cumulative = 0.0
    for upper in sorted(buckets):
        cumulative = buckets[upper]
        if cumulative >= target:
            return upper * 1000.0  # buckets are in seconds → ms
    return None


@router.get("/operations/ai/metrics", response_model=AiMetricsOut)
async def ai_metrics() -> AiMetricsOut:
    by_provider: dict[str, dict[str, float]] = {}

    chat_total_samples = _collect_sample("metaomix_ai_chat_calls_total")
    chat_success_samples = _collect_sample("metaomix_ai_chat_calls_total")
    fallback_samples = _collect_sample("metaomix_ai_fallback_total")
    cache_events = _collect_sample("metaomix_embedding_cache_events_total")

    chat_calls_24h = int(sum(chat_total_samples.values()))
    success_total = sum(
        v
        for k, v in chat_success_samples.items()
        if _label_value(k, "outcome") == "success"
    )
    chat_success_rate = success_total / chat_calls_24h if chat_calls_24h > 0 else None

    fallback_total = sum(fallback_samples.values())
    fallback_rate = (
        fallback_total / chat_calls_24h if chat_calls_24h > 0 else None
    )

    cache_hits = sum(
        v for k, v in cache_events.items() if _label_value(k, "outcome") == "hit"
    )
    cache_misses = sum(
        v for k, v in cache_events.items() if _label_value(k, "outcome") == "miss"
    )
    cache_total = cache_hits + cache_misses
    cache_hit_rate = cache_hits / cache_total if cache_total > 0 else None

    # Latency — from histogram buckets exported with `_bucket` suffix.
    bucket_samples: dict[str, dict[float, float]] = {}
    bucket_total: dict[str, float] = {}
    for fam in REGISTRY.collect():
        if fam.name != "metaomix_ai_chat_latency_seconds":
            continue
        for sample in fam.samples:
            if sample.name.endswith("_bucket"):
                provider = sample.labels.get("provider", "unknown")
                upper = float(sample.labels.get("le", "+Inf"))
                bucket_samples.setdefault(provider, {})[upper] = float(sample.value)
            elif sample.name.endswith("_count"):
                provider = sample.labels.get("provider", "unknown")
                bucket_total[provider] = float(sample.value)

    latencies: list[float] = []
    for provider, buckets in bucket_samples.items():
        total = bucket_total.get(provider, 0.0)
        p95 = _percentile_from_buckets(buckets, total, 0.95)
        if p95 is not None:
            latencies.append(p95)
            by_provider.setdefault(provider, {})["latency_p95_ms"] = p95

    chat_latency_p95_ms = max(latencies) if latencies else None

    return AiMetricsOut(
        chat_calls_24h=chat_calls_24h,
        chat_success_rate=round(chat_success_rate, 4) if chat_success_rate is not None else None,
        chat_latency_p95_ms=round(chat_latency_p95_ms, 1) if chat_latency_p95_ms is not None else None,
        fallback_rate=round(fallback_rate, 4) if fallback_rate is not None else None,
        embedding_cache_hit_rate=round(cache_hit_rate, 4) if cache_hit_rate is not None else None,
        by_provider=by_provider,
    )


class FlowerHealthOut(ApiModel):
    healthy: bool
    url: str
    external_url: str
    detail: str | None
    latency_ms: float | None


@router.get("/health/flower", response_model=FlowerHealthOut)
async def flower_health() -> FlowerHealthOut:
    """FE-GAP-052 — Flower reachability probe.

    `url` is the docker-internal URL the API uses for the server-to-server
    health check (e.g. `http://flower:5555`). `external_url` is the
    browser-facing URL (e.g. `http://localhost:5556`) that the UI embeds in
    the sandboxed iframe — the browser cannot resolve docker DNS names.
    """
    flower_url = getattr(settings, "flower_url", None) or "http://flower:5555"
    external_url = getattr(settings, "flower_external_url", None) or "http://localhost:5556"
    timeout = httpx.Timeout(2.0, connect=1.5)
    import time

    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            res = await client.get(f"{flower_url}/api/workers")
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            if res.status_code == 200:
                payload: Any = res.json() if res.content else {}
                worker_count = len(payload) if isinstance(payload, dict) else 0
                return FlowerHealthOut(
                    healthy=True,
                    url=flower_url,
                    external_url=external_url,
                    detail=f"{worker_count} worker(s) responding",
                    latency_ms=round(elapsed_ms, 1),
                )
            return FlowerHealthOut(
                healthy=False,
                url=flower_url,
                external_url=external_url,
                detail=f"HTTP {res.status_code}",
                latency_ms=round(elapsed_ms, 1),
            )
    except httpx.HTTPError as err:
        return FlowerHealthOut(
            healthy=False,
            url=flower_url,
            external_url=external_url,
            detail=str(err) or err.__class__.__name__,
            latency_ms=None,
        )
