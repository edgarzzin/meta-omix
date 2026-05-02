from __future__ import annotations

import hashlib
import json
from datetime import UTC, datetime
from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app.ai.providers import SummarizeRequest, provider_registry
from app.db.session import get_session
from app.errors import NotFoundError
from app.models.dataset import Dataset
from app.models.report import Report
from app.schemas.common import ProvenanceMeta
from app.schemas.report import ReportCreate, ReportRead

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.common import ApiModel, PagedResponse, PageMeta, Pagination

router = APIRouter(prefix="/reports", tags=["reports"])


class ReportListItem(ApiModel):
    id: UUID
    dataset_id: UUID
    title: str
    summary: str | None
    provider: str
    model: str
    created_at: datetime


@router.get("", response_model=PagedResponse[ReportListItem])
async def list_reports(
    pagination: Pagination = Depends(),
    dataset_id: UUID | None = None,
    provider: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> PagedResponse[ReportListItem]:
    from sqlalchemy import func

    stmt = select(Report)
    count_stmt = select(func.count()).select_from(Report)
    if dataset_id is not None:
        stmt = stmt.where(Report.dataset_id == dataset_id)
        count_stmt = count_stmt.where(Report.dataset_id == dataset_id)
    if provider:
        stmt = stmt.where(Report.provider == provider)
        count_stmt = count_stmt.where(Report.provider == provider)
    stmt = (
        stmt.order_by(Report.created_at.desc())
        .offset(pagination.offset)
        .limit(pagination.limit)
    )
    total = (await session.execute(count_stmt)).scalar_one()
    rows = list((await session.execute(stmt)).scalars().all())
    items = [
        ReportListItem(
            id=r.id,
            dataset_id=r.dataset_id,
            title=r.title,
            summary=r.summary,
            provider=r.provider,
            model=r.model,
            created_at=r.created_at,
        )
        for r in rows
    ]
    return PagedResponse(
        items=items,
        meta=PageMeta.build(
            page=pagination.page,
            page_size=pagination.page_size,
            total=int(total),
        ),
    )


def _build_text_block(d: Dataset) -> str:
    return (
        f"Title: {d.title}\n"
        f"Source: {d.source}:{d.external_id}\n"
        f"Organism: {d.organism or 'unknown'}\n"
        f"Disease: {d.disease or 'unknown'}\n"
        f"Tissue: {d.tissue or 'unknown'}\n"
        f"Data type: {d.data_type or 'unknown'}\n"
        f"Platform: {d.platform or 'unknown'}\n"
        f"Year: {d.year or 'unknown'}\n"
        f"Sample count: {d.sample_count}\n"
        f"Citations: {d.citations_count}\n"
        f"Papers derived: {d.papers_derived_count}\n"
        f"Opportunity score: {d.opportunity_score:.1f}\n"
        if d.opportunity_score is not None
        else f"Summary:\n{d.summary or '(no summary provided)'}\n"
    )


@router.post("", response_model=ReportRead)
async def create_report(
    payload: ReportCreate,
    session: AsyncSession = Depends(get_session),
) -> ReportRead:
    stmt = select(Dataset).where(Dataset.id == payload.dataset_id)
    dataset = (await session.execute(stmt)).scalars().first()
    if dataset is None:
        raise NotFoundError(f"Dataset {payload.dataset_id} not found.")

    text = _build_text_block(dataset)
    summarize = SummarizeRequest(
        text=text,
        style="overview" if payload.style == "overview" else payload.style,
        locale=payload.locale,
        seed=payload.seed,
        model=payload.model,
    )
    response = await provider_registry.summarize_with_fallback(
        summarize, preferred=payload.provider
    )

    prompt_blob = json.dumps(
        {"style": payload.style, "locale": payload.locale, "text": text},
        sort_keys=True,
    )
    prompt_hash = hashlib.sha256(prompt_blob.encode("utf-8")).hexdigest()
    response_hash = hashlib.sha256(response.content.encode("utf-8")).hexdigest()

    title = f"Report — {dataset.source}:{dataset.external_id}"
    report = Report(
        dataset_id=dataset.id,
        title=title,
        body_markdown=response.content,
        summary=response.content[:300] + ("…" if len(response.content) > 300 else ""),
        provider=response.provider,
        model=response.model,
        seed=response.seed,
        prompt_hash=prompt_hash,
        response_hash=response_hash,
        parameters={"style": payload.style, "locale": payload.locale},
        sections={"raw_markdown": response.content},
    )
    session.add(report)
    await session.commit()
    await session.refresh(report)

    return ReportRead(
        id=report.id,
        dataset_id=report.dataset_id,
        title=report.title,
        body_markdown=report.body_markdown,
        summary=report.summary,
        provenance=ProvenanceMeta(
            provider=response.provider,
            model=response.model,
            task="summarize",
            seed=response.seed,
            prompt_hash=prompt_hash,
            response_hash=response_hash,
            generated_at=datetime.now(UTC),
        ),
        sections=report.sections,
        created_at=report.created_at,
    )


@router.get("/{report_id}", response_model=ReportRead)
async def get_report(
    report_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> ReportRead:
    stmt = select(Report).where(Report.id == report_id)
    report = (await session.execute(stmt)).scalars().first()
    if report is None:
        raise NotFoundError(f"Report {report_id} not found.")
    return ReportRead(
        id=report.id,
        dataset_id=report.dataset_id,
        title=report.title,
        body_markdown=report.body_markdown,
        summary=report.summary,
        provenance=ProvenanceMeta(
            provider=report.provider,
            model=report.model,
            task="summarize",
            seed=report.seed,
            prompt_hash=report.prompt_hash,
            response_hash=report.response_hash,
            generated_at=report.created_at,
        ),
        sections=report.sections,
        created_at=report.created_at,
    )
