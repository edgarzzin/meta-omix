from __future__ import annotations

import asyncio
import contextlib
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Literal

import httpx
import structlog
from redis.asyncio import Redis
from sqlalchemy import func, select, text

from app.ai.providers import provider_registry
from app.ai.providers.ollama import OllamaProvider
from app.config import settings
from app.models.dataset import Dataset
from app.models.paper import Paper
from app.models.report import Report
from app.models.user_secret import UserSecret

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

logger = structlog.get_logger("metaomix.system.status")


@dataclass(slots=True)
class ServiceHealth:
    name: str
    healthy: bool
    detail: str | None = None
    latency_ms: int | None = None


@dataclass(slots=True)
class OllamaModelInfo:
    name: str
    size_bytes: int
    digest: str | None
    parameter_size: str | None
    family: str | None
    quantization: str | None
    modified_at: str | None


@dataclass(slots=True)
class IndexStats:
    datasets_total: int
    datasets_scored: int
    datasets_embedded: int
    papers_total: int
    reports_total: int
    byok_active: int


@dataclass(slots=True)
class SystemStatus:
    api: ServiceHealth
    database: ServiceHealth
    redis: ServiceHealth
    minio: ServiceHealth
    ollama: ServiceHealth
    ollama_models: list[OllamaModelInfo] = field(default_factory=list)
    active_chat_model: str | None = None
    active_embed_model: str | None = None
    embeddings_backend: str = "local"
    embeddings_model: str = ""
    stats: IndexStats | None = None
    network_status: Literal["online", "offline", "degraded"] = "online"
    checked_at: datetime = field(default_factory=lambda: datetime.now(UTC))


class SystemStatusService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def gather(self) -> SystemStatus:
        db_task = self._check_database()
        redis_task = self._check_redis()
        minio_task = self._check_minio()
        ollama_task = self._check_ollama()
        models_task = self._list_ollama_models()
        stats_task = self._collect_stats()

        db, rd, mn, ol, models, stats = await asyncio.gather(
            db_task, redis_task, minio_task, ollama_task, models_task, stats_task
        )

        active_chat = self._pick_active_chat_model(models)
        network = self._derive_network(db, rd, ol)

        return SystemStatus(
            api=ServiceHealth(name="api", healthy=True),
            database=db,
            redis=rd,
            minio=mn,
            ollama=ol,
            ollama_models=models,
            active_chat_model=active_chat,
            active_embed_model=settings.embeddings_model,
            embeddings_backend=settings.embeddings_backend,
            embeddings_model=settings.embeddings_model,
            stats=stats,
            network_status=network,
        )

    async def _check_database(self) -> ServiceHealth:
        start = datetime.now(UTC)
        try:
            await self.session.execute(text("SELECT 1"))
            elapsed = int((datetime.now(UTC) - start).total_seconds() * 1000)
            return ServiceHealth(name="postgres", healthy=True, latency_ms=elapsed)
        except Exception as exc:
            return ServiceHealth(name="postgres", healthy=False, detail=str(exc))

    async def _check_redis(self) -> ServiceHealth:
        start = datetime.now(UTC)
        try:
            r = Redis.from_url(str(settings.redis_url))
            try:
                await r.ping()
            finally:
                await r.aclose()
            elapsed = int((datetime.now(UTC) - start).total_seconds() * 1000)
            return ServiceHealth(name="redis", healthy=True, latency_ms=elapsed)
        except Exception as exc:
            return ServiceHealth(name="redis", healthy=False, detail=str(exc))

    async def _check_minio(self) -> ServiceHealth:
        url = f"http{'s' if settings.minio_use_ssl else ''}://{settings.minio_endpoint}/minio/health/live"
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                r = await client.get(url)
            return ServiceHealth(
                name="minio",
                healthy=r.status_code == 200,
                detail=None if r.status_code == 200 else f"status={r.status_code}",
            )
        except Exception as exc:
            return ServiceHealth(name="minio", healthy=False, detail=str(exc))

    async def _check_ollama(self) -> ServiceHealth:
        with contextlib.suppress(Exception):
            await provider_registry.initialize()
        try:
            provider = provider_registry.get("ollama")
        except Exception:
            return ServiceHealth(name="ollama", healthy=False, detail="not registered")
        h = await provider.health_check()
        return ServiceHealth(name="ollama", healthy=h.healthy, detail=h.detail)

    async def _list_ollama_models(self) -> list[OllamaModelInfo]:
        try:
            await provider_registry.initialize()
            provider = provider_registry.get("ollama")
            if not isinstance(provider, OllamaProvider):
                return []
            raw = await provider.list_models()
        except Exception as exc:
            logger.debug("ollama_models_unavailable", error=str(exc))
            return []
        out: list[OllamaModelInfo] = []
        for m in raw:
            details = m.get("details") or {}
            out.append(
                OllamaModelInfo(
                    name=m.get("name") or m.get("model") or "",
                    size_bytes=int(m.get("size") or 0),
                    digest=m.get("digest"),
                    parameter_size=details.get("parameter_size"),
                    family=details.get("family") or details.get("families", [None])[0]
                    if details.get("families")
                    else details.get("family"),
                    quantization=details.get("quantization_level"),
                    modified_at=m.get("modified_at"),
                )
            )
        out.sort(key=lambda x: x.size_bytes, reverse=True)
        return out

    async def _collect_stats(self) -> IndexStats:
        try:
            datasets_total = (
                await self.session.execute(select(func.count()).select_from(Dataset))
            ).scalar_one()
            datasets_scored = (
                await self.session.execute(
                    select(func.count())
                    .select_from(Dataset)
                    .where(Dataset.opportunity_score.is_not(None))
                )
            ).scalar_one()
            datasets_embedded = (
                await self.session.execute(
                    select(func.count()).select_from(Dataset).where(Dataset.embedding.is_not(None))
                )
            ).scalar_one()
            papers_total = (
                await self.session.execute(select(func.count()).select_from(Paper))
            ).scalar_one()
            reports_total = (
                await self.session.execute(select(func.count()).select_from(Report))
            ).scalar_one()
            byok_active = (
                await self.session.execute(
                    select(func.count())
                    .select_from(UserSecret)
                    .where(UserSecret.is_active.is_(True))
                )
            ).scalar_one()
            return IndexStats(
                datasets_total=int(datasets_total),
                datasets_scored=int(datasets_scored),
                datasets_embedded=int(datasets_embedded),
                papers_total=int(papers_total),
                reports_total=int(reports_total),
                byok_active=int(byok_active),
            )
        except Exception as exc:
            logger.warning("stats_collection_failed", error=str(exc))
            return IndexStats(0, 0, 0, 0, 0, 0)

    @staticmethod
    def _pick_active_chat_model(models: list[OllamaModelInfo]) -> str | None:
        if not models:
            return None
        preferred_order = (
            settings.ollama_default_model,
            "qwen2.5:7b",
            "qwen2.5:14b",
            "llama3.2:3b",
            "llama3.3:70b",
            "mistral-small",
        )
        names = {m.name for m in models}
        for p in preferred_order:
            if p in names:
                return p
        for m in models:
            if not (m.name.endswith("embed") or "embed" in m.name):
                return m.name
        return models[0].name

    @staticmethod
    def _derive_network(
        db: ServiceHealth, redis_h: ServiceHealth, ollama_h: ServiceHealth
    ) -> Literal["online", "offline", "degraded"]:
        if db.healthy and redis_h.healthy and ollama_h.healthy:
            return "online"
        if not db.healthy and not redis_h.healthy:
            return "offline"
        return "degraded"


@dataclass(slots=True)
class OnboardingStep:
    id: str
    title: str
    description: str
    status: Literal["done", "ready", "blocked", "in_progress"]
    cta_label: str | None = None
    cta_href: str | None = None


def derive_onboarding_steps(status: SystemStatus) -> list[OnboardingStep]:
    steps: list[OnboardingStep] = []
    has_chat_model = status.active_chat_model is not None
    has_datasets = bool(status.stats and status.stats.datasets_total > 0)
    has_scored = bool(status.stats and status.stats.datasets_scored > 0)
    has_embedded = bool(status.stats and status.stats.datasets_embedded > 0)

    steps.append(
        OnboardingStep(
            id="services",
            title="Services online",
            description="Postgres, Redis, MinIO and Ollama running locally.",
            status="done"
            if (status.database.healthy and status.redis.healthy and status.ollama.healthy)
            else "blocked",
            cta_label=None,
        )
    )

    steps.append(
        OnboardingStep(
            id="model",
            title="Pick a local LLM model",
            description="Pull at least one Ollama model. Recommended: qwen2.5:7b for balanced quality.",
            status="done" if has_chat_model else "ready",
            cta_label="Open Models" if not has_chat_model else "Manage models",
            cta_href="/settings/models",
        )
    )

    steps.append(
        OnboardingStep(
            id="ingest",
            title="Ingest your first datasets",
            description="Pull GEO records by term. We'll normalize metadata and link papers automatically.",
            status="done" if has_datasets else ("ready" if has_chat_model else "blocked"),
            cta_label="Run ingestion" if not has_datasets else "Ingest more",
            cta_href="/onboard",
        )
    )

    steps.append(
        OnboardingStep(
            id="score",
            title="Compute Opportunity Scores",
            description="Six-component weighted score with full provenance.",
            status="done" if has_scored else ("ready" if has_datasets else "blocked"),
            cta_label="Score datasets" if not has_scored else "Re-score",
            cta_href="/onboard",
        )
    )

    steps.append(
        OnboardingStep(
            id="embed",
            title="Generate embeddings (semantic search)",
            description="PubMedBERT runs locally. Required for semantic search.",
            status="done" if has_embedded else ("ready" if has_datasets else "blocked"),
            cta_label="Generate embeddings" if not has_embedded else "Re-embed",
            cta_href="/onboard",
        )
    )

    steps.append(
        OnboardingStep(
            id="explore",
            title="Explore datasets",
            description="Search, compare, and generate reports.",
            status="done" if (has_datasets and has_scored) else "blocked",
            cta_label="Open search",
            cta_href="/search",
        )
    )

    return steps
