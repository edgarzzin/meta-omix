from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Literal

from fastapi import APIRouter, Depends

from app.db.session import get_session
from app.schemas.common import ApiModel
from app.services.system.status import (
    SystemStatusService,
    derive_onboarding_steps,
)

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/system", tags=["system"])


class ServiceHealthOut(ApiModel):
    name: str
    healthy: bool
    detail: str | None = None
    latency_ms: int | None = None


class OllamaModelOut(ApiModel):
    name: str
    size_bytes: int
    digest: str | None = None
    parameter_size: str | None = None
    family: str | None = None
    quantization: str | None = None
    modified_at: str | None = None


class IndexStatsOut(ApiModel):
    datasets_total: int
    datasets_scored: int
    datasets_embedded: int
    papers_total: int
    reports_total: int
    byok_active: int


class SystemStatusOut(ApiModel):
    api: ServiceHealthOut
    database: ServiceHealthOut
    redis: ServiceHealthOut
    minio: ServiceHealthOut
    ollama: ServiceHealthOut
    ollama_models: list[OllamaModelOut]
    active_chat_model: str | None
    active_embed_model: str | None
    embeddings_backend: str
    embeddings_model: str
    stats: IndexStatsOut
    network_status: Literal["online", "offline", "degraded"]
    checked_at: datetime


class OnboardingStepOut(ApiModel):
    id: str
    title: str
    description: str
    status: Literal["done", "ready", "blocked", "in_progress"]
    cta_label: str | None = None
    cta_href: str | None = None


class OnboardingStateOut(ApiModel):
    completed: bool
    next_step_id: str | None
    steps: list[OnboardingStepOut]


@router.get("/status", response_model=SystemStatusOut)
async def get_status(
    session: AsyncSession = Depends(get_session),
) -> SystemStatusOut:
    svc = SystemStatusService(session)
    s = await svc.gather()
    return SystemStatusOut(
        api=ServiceHealthOut(
            name=s.api.name, healthy=s.api.healthy, detail=s.api.detail, latency_ms=s.api.latency_ms
        ),
        database=ServiceHealthOut(
            name=s.database.name,
            healthy=s.database.healthy,
            detail=s.database.detail,
            latency_ms=s.database.latency_ms,
        ),
        redis=ServiceHealthOut(
            name=s.redis.name,
            healthy=s.redis.healthy,
            detail=s.redis.detail,
            latency_ms=s.redis.latency_ms,
        ),
        minio=ServiceHealthOut(
            name=s.minio.name,
            healthy=s.minio.healthy,
            detail=s.minio.detail,
            latency_ms=s.minio.latency_ms,
        ),
        ollama=ServiceHealthOut(
            name=s.ollama.name,
            healthy=s.ollama.healthy,
            detail=s.ollama.detail,
            latency_ms=s.ollama.latency_ms,
        ),
        ollama_models=[
            OllamaModelOut(
                name=m.name,
                size_bytes=m.size_bytes,
                digest=m.digest,
                parameter_size=m.parameter_size,
                family=m.family,
                quantization=m.quantization,
                modified_at=m.modified_at,
            )
            for m in s.ollama_models
        ],
        active_chat_model=s.active_chat_model,
        active_embed_model=s.active_embed_model,
        embeddings_backend=s.embeddings_backend,
        embeddings_model=s.embeddings_model,
        stats=IndexStatsOut(
            datasets_total=s.stats.datasets_total if s.stats else 0,
            datasets_scored=s.stats.datasets_scored if s.stats else 0,
            datasets_embedded=s.stats.datasets_embedded if s.stats else 0,
            papers_total=s.stats.papers_total if s.stats else 0,
            reports_total=s.stats.reports_total if s.stats else 0,
            byok_active=s.stats.byok_active if s.stats else 0,
        ),
        network_status=s.network_status,
        checked_at=s.checked_at,
    )


@router.get("/onboarding", response_model=OnboardingStateOut)
async def get_onboarding(
    session: AsyncSession = Depends(get_session),
) -> OnboardingStateOut:
    svc = SystemStatusService(session)
    s = await svc.gather()
    steps = derive_onboarding_steps(s)
    next_step = next((st.id for st in steps if st.status == "ready"), None)
    completed = all(st.status == "done" for st in steps)
    return OnboardingStateOut(
        completed=completed,
        next_step_id=next_step,
        steps=[
            OnboardingStepOut(
                id=st.id,
                title=st.title,
                description=st.description,
                status=st.status,
                cta_label=st.cta_label,
                cta_href=st.cta_href,
            )
            for st in steps
        ],
    )
