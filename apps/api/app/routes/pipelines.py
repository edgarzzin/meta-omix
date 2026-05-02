"""Pipeline runs endpoint — FE-GAP-041.

Persisted history of Snakemake executions per pipeline kind. The model lives
in `apps/api/app/models/pipeline_run.py`; the migration that creates the table
is `e5j6k7l8m9n0_pipeline_runs`.

Pipelines write to this table from the Celery worker that drives Snakemake;
the UI consumes `GET /pipelines/runs` to render the history grid in
`/pipelines/[kind]`.
"""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select

from app.db.session import get_session
from app.models.pipeline_run import PipelineRun
from app.schemas.common import ApiModel

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/pipelines", tags=["pipelines"])


class PipelineRunRead(ApiModel):
    id: UUID
    kind: str
    started_at: datetime
    finished_at: datetime | None
    status: str
    snakemake_log_url: str | None
    params: dict


@router.get("/runs", response_model=list[PipelineRunRead])
async def list_pipeline_runs(
    kind: str | None = Query(default=None),
    status: str | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    session: AsyncSession = Depends(get_session),
) -> list[PipelineRunRead]:
    stmt = select(PipelineRun).order_by(PipelineRun.started_at.desc()).limit(limit)
    if kind:
        stmt = stmt.where(PipelineRun.kind == kind)
    if status:
        stmt = stmt.where(PipelineRun.status == status)
    rows = (await session.execute(stmt)).scalars().all()
    return [
        PipelineRunRead(
            id=r.id,
            kind=r.kind,
            started_at=r.started_at,
            finished_at=r.finished_at,
            status=r.status,
            snakemake_log_url=r.snakemake_log_url,
            params=r.params,
        )
        for r in rows
    ]
