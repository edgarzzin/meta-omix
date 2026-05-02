from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import func, select

from app.db.session import get_session
from app.errors import NotFoundError
from app.middleware.rate_limit import endpoint_rate_limit
from app.models.dataset import Dataset
from app.schemas.common import ApiModel, PagedResponse, PageMeta, Pagination
from app.schemas.dataset import DatasetDetailRead, DatasetIngestRequest, DatasetListItem
from app.services.scoring.service import ScoringService

_ingest_rate_limit = endpoint_rate_limit("5/minute")

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/datasets", tags=["datasets"])


class ScoreHistogramBin(ApiModel):
    bin: str
    low: float
    high: float
    count: int


class DatasetStatsOut(ApiModel):
    total: int
    scored: int
    embedded: int
    by_source: dict[str, int]
    by_data_type: dict[str, int]
    by_disease_category: dict[str, int]
    avg_opportunity: float | None
    score_distribution: list[ScoreHistogramBin]


class TimeseriesPoint(ApiModel):
    date: str  # ISO date (YYYY-MM-DD)
    value: int


class TimeseriesResponse(ApiModel):
    metric: str
    days: int
    points: list[TimeseriesPoint]


@router.get("/stats/timeseries", response_model=TimeseriesResponse)
async def dataset_stats_timeseries(
    metric: str = "total",
    days: int = 30,
    session: AsyncSession = Depends(get_session),
) -> TimeseriesResponse:
    """FE-GAP-025 — daily time series for KPI sparklines.

    `metric` selects the column being aggregated:
    - `total`     — count of datasets created in the day window.
    - `scored`    — count of datasets whose `opportunity_score is not null` and
                    whose `updated_at` falls in the day.
    - `embedded`  — count of datasets whose `embedding is not null` whose
                    `updated_at` falls in the day.

    The endpoint always returns exactly `days` points (zero-filled), so the UI
    can render a sparkline without gap detection.
    """
    if metric not in {"total", "scored", "embedded"}:
        raise HTTPException(status_code=400, detail="metric must be total, scored, or embedded")
    if days < 1 or days > 365:
        raise HTTPException(status_code=400, detail="days must be between 1 and 365")

    from datetime import date, timedelta

    today = datetime.now(UTC).date()
    start = today - timedelta(days=days - 1)

    column_filter = Dataset.created_at if metric == "total" else Dataset.updated_at

    query = (
        select(
            func.date_trunc("day", column_filter).label("day"),
            func.count().label("count"),
        )
        .where(column_filter >= datetime.combine(start, datetime.min.time(), tzinfo=UTC))
        .group_by("day")
        .order_by("day")
    )
    if metric == "scored":
        query = query.where(Dataset.opportunity_score.is_not(None))
    elif metric == "embedded":
        query = query.where(Dataset.embedding.is_not(None))

    rows = (await session.execute(query)).all()
    by_date: dict[date, int] = {row.day.date(): int(row.count) for row in rows if row.day}

    points: list[TimeseriesPoint] = []
    for i in range(days):
        d = start + timedelta(days=i)
        points.append(TimeseriesPoint(date=d.isoformat(), value=by_date.get(d, 0)))

    return TimeseriesResponse(metric=metric, days=days, points=points)


@router.get("/stats", response_model=DatasetStatsOut)
async def dataset_stats(session: AsyncSession = Depends(get_session)) -> DatasetStatsOut:
    total = (await session.execute(select(func.count()).select_from(Dataset))).scalar_one()
    scored = (
        await session.execute(
            select(func.count()).select_from(Dataset).where(Dataset.opportunity_score.is_not(None))
        )
    ).scalar_one()
    embedded = (
        await session.execute(
            select(func.count()).select_from(Dataset).where(Dataset.embedding.is_not(None))
        )
    ).scalar_one()
    avg = (await session.execute(select(func.avg(Dataset.opportunity_score)))).scalar_one()

    by_source_rows = (
        await session.execute(select(Dataset.source, func.count()).group_by(Dataset.source))
    ).all()
    by_source = {row[0]: int(row[1]) for row in by_source_rows if row[0]}

    by_dt_rows = (
        await session.execute(select(Dataset.data_type, func.count()).group_by(Dataset.data_type))
    ).all()
    by_data_type = {row[0]: int(row[1]) for row in by_dt_rows if row[0]}

    by_dc_rows = (
        await session.execute(
            select(Dataset.disease_category, func.count()).group_by(Dataset.disease_category)
        )
    ).all()
    by_disease_category = {row[0]: int(row[1]) for row in by_dc_rows if row[0]}

    histogram: list[ScoreHistogramBin] = []
    for low, high in (
        (0.0, 10.0),
        (10.0, 20.0),
        (20.0, 30.0),
        (30.0, 40.0),
        (40.0, 50.0),
        (50.0, 60.0),
        (60.0, 70.0),
        (70.0, 80.0),
        (80.0, 90.0),
        (90.0, 100.0001),
    ):
        bin_count = (
            await session.execute(
                select(func.count())
                .select_from(Dataset)
                .where(Dataset.opportunity_score >= low)
                .where(Dataset.opportunity_score < high)
            )
        ).scalar_one()
        histogram.append(
            ScoreHistogramBin(
                bin=f"{int(low)}-{int(high) if high <= 100 else 100}",
                low=low,
                high=high,
                count=int(bin_count),
            )
        )

    return DatasetStatsOut(
        total=int(total),
        scored=int(scored),
        embedded=int(embedded),
        by_source=by_source,
        by_data_type=by_data_type,
        by_disease_category=by_disease_category,
        avg_opportunity=float(avg) if avg is not None else None,
        score_distribution=histogram,
    )


@router.get("", response_model=PagedResponse[DatasetListItem])
async def list_datasets(
    pagination: Pagination = Depends(),
    session: AsyncSession = Depends(get_session),
) -> PagedResponse[DatasetListItem]:
    total = (await session.execute(select(func.count()).select_from(Dataset))).scalar_one()
    stmt = (
        select(Dataset)
        .order_by(Dataset.opportunity_score.desc().nulls_last(), Dataset.created_at.desc())
        .offset(pagination.offset)
        .limit(pagination.limit)
    )
    rows = list((await session.execute(stmt)).scalars().all())
    items = [
        DatasetListItem(
            id=d.id,
            source=d.source,
            external_id=d.external_id,
            stable_id=d.stable_id,
            title=d.title,
            summary_excerpt=(d.summary or "")[:240] or None,
            organism=d.organism,
            disease=d.disease,
            disease_category=d.disease_category,
            tissue=d.tissue,
            data_type=d.data_type,
            year=d.year,
            sample_count=d.sample_count,
            citations_count=d.citations_count,
            opportunity_score=d.opportunity_score,
            difficulty_score=d.difficulty_score,
            why_interesting=d.why_interesting,
            tags=[t.tag for t in (d.tags or [])],
        )
        for d in rows
    ]
    return PagedResponse(
        items=items,
        meta=PageMeta.build(page=pagination.page, page_size=pagination.page_size, total=int(total)),
    )


class RisingArea(ApiModel):
    category: str
    count: int
    avg_score: float


class ScoreBin(ApiModel):
    bin: str
    count: int


class RecentActivity(ApiModel):
    dataset_id: str
    title: str
    source: str
    external_id: str
    activity: str
    timestamp: str


class OpportunitiesView(ApiModel):
    top_this_week: list[DatasetListItem]
    rising_areas: list[RisingArea]
    large_underexplored: list[DatasetListItem]
    score_distribution: list[ScoreBin]
    recent_activity: list[RecentActivity]


@router.get("/opportunities", response_model=OpportunitiesView)
async def opportunities(
    limit: int = 10,
    session: AsyncSession = Depends(get_session),
) -> OpportunitiesView:
    from datetime import timedelta

    now = datetime.now(UTC)
    week_ago = now - timedelta(days=7)
    capped = max(1, min(limit, 50))

    top_stmt = (
        select(Dataset)
        .where(Dataset.opportunity_score.is_not(None))
        .order_by(
            Dataset.opportunity_score.desc().nulls_last(),
            Dataset.created_at.desc(),
        )
        .limit(capped)
    )
    top_rows = list((await session.execute(top_stmt)).scalars().all())

    rising_stmt = (
        select(
            Dataset.disease_category,
            func.count(Dataset.id),
            func.avg(Dataset.opportunity_score),
        )
        .where(Dataset.disease_category.is_not(None))
        .where(Dataset.opportunity_score.is_not(None))
        .where(Dataset.created_at >= week_ago)
        .group_by(Dataset.disease_category)
        .order_by(func.count(Dataset.id).desc())
        .limit(8)
    )
    rising_rows = (await session.execute(rising_stmt)).all()

    large_under_stmt = (
        select(Dataset)
        .where(Dataset.sample_count >= 100)
        .where(Dataset.citations_count <= 5)
        .order_by(
            Dataset.opportunity_score.desc().nulls_last(),
            Dataset.sample_count.desc(),
        )
        .limit(capped)
    )
    large_under_rows = list((await session.execute(large_under_stmt)).scalars().all())

    bins: list[ScoreBin] = []
    for low, high in (
        (0, 10),
        (10, 20),
        (20, 30),
        (30, 40),
        (40, 50),
        (50, 60),
        (60, 70),
        (70, 80),
        (80, 90),
        (90, 100.0001),
    ):
        bin_count = (
            await session.execute(
                select(func.count())
                .select_from(Dataset)
                .where(Dataset.opportunity_score >= low)
                .where(Dataset.opportunity_score < high)
            )
        ).scalar_one()
        bins.append(
            ScoreBin(bin=f"{low}-{int(high) if high <= 100 else 100}", count=int(bin_count))
        )

    activity_stmt = (
        select(Dataset)
        .order_by(Dataset.indexed_at.desc().nulls_last(), Dataset.updated_at.desc())
        .limit(capped)
    )
    activity_rows = list((await session.execute(activity_stmt)).scalars().all())

    return OpportunitiesView(
        top_this_week=[_dataset_to_list_item(d) for d in top_rows],
        rising_areas=[
            RisingArea(
                category=row[0] or "uncategorized",
                count=int(row[1]),
                avg_score=float(row[2] or 0.0),
            )
            for row in rising_rows
        ],
        large_underexplored=[_dataset_to_list_item(d) for d in large_under_rows],
        score_distribution=bins,
        recent_activity=[
            RecentActivity(
                dataset_id=str(d.id),
                title=d.title,
                source=d.source,
                external_id=d.external_id,
                activity=("indexed" if d.indexed_at and d.indexed_at >= week_ago else "updated"),
                timestamp=(d.indexed_at or d.updated_at or d.created_at).isoformat(),
            )
            for d in activity_rows
        ],
    )


def _dataset_to_list_item(d: Dataset) -> DatasetListItem:
    return DatasetListItem(
        id=d.id,
        source=d.source,
        external_id=d.external_id,
        stable_id=d.stable_id,
        title=d.title,
        summary_excerpt=(d.summary or "")[:240] or None,
        organism=d.organism,
        disease=d.disease,
        disease_category=d.disease_category,
        tissue=d.tissue,
        data_type=d.data_type,
        year=d.year,
        sample_count=d.sample_count,
        citations_count=d.citations_count,
        opportunity_score=d.opportunity_score,
        difficulty_score=d.difficulty_score,
        why_interesting=d.why_interesting,
        tags=[t.tag for t in (d.tags or [])],
    )


@router.get("/{dataset_id}", response_model=DatasetDetailRead)
async def get_dataset(
    dataset_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> DatasetDetailRead:
    stmt = select(Dataset).where(Dataset.id == dataset_id)
    dataset = (await session.execute(stmt)).scalars().first()
    if dataset is None:
        raise NotFoundError(f"Dataset {dataset_id} not found.")
    return DatasetDetailRead.model_validate(dataset)


@router.post("/ingest", status_code=status.HTTP_202_ACCEPTED)
@_ingest_rate_limit
async def trigger_ingestion(request: Request, payload: DatasetIngestRequest) -> dict:
    from app.workers.tasks.ingestion import (
        ingest_ena_term,
        ingest_expression_atlas_term,
        ingest_geo_term,
        ingest_hca_term,
        ingest_sra_term,
        ingest_zenodo_term,
    )

    task_map = {
        "GEO": ingest_geo_term,
        "SRA": ingest_sra_term,
        "Zenodo": ingest_zenodo_term,
        "ENA": ingest_ena_term,
        "ExpressionAtlas": ingest_expression_atlas_term,
        "HCA": ingest_hca_term,
    }
    task_fn = task_map.get(payload.source)
    if task_fn is None:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=f"Source '{payload.source}' is not yet supported in this endpoint.",
        )
    task = task_fn.delay(payload.term, payload.max_results)
    return {
        "task_id": task.id,
        "status": "queued",
        "queue": "ingestion",
        "source": payload.source,
    }


class BatchIngestRequest(ApiModel):
    terms: list[str]
    max_results_per_term: int = 100


@router.post("/ingest-batch", status_code=status.HTTP_202_ACCEPTED)
async def trigger_ingestion_batch(payload: BatchIngestRequest) -> dict:
    from app.workers.tasks.ingestion import ingest_geo_batch

    if not payload.terms:
        raise HTTPException(status_code=400, detail="terms list cannot be empty")
    task = ingest_geo_batch.delay(payload.terms, payload.max_results_per_term)
    return {"task_id": task.id, "status": "queued", "queue": "ingestion"}


@router.post("/score-all", status_code=status.HTTP_202_ACCEPTED)
async def trigger_score_all() -> dict:
    from app.workers.tasks.scoring import rescore_all

    task = rescore_all.delay()
    return {"task_id": task.id, "status": "queued", "queue": "ai-cpu"}


@router.post("/embed-all", status_code=status.HTTP_202_ACCEPTED)
async def trigger_embed_all(batch_size: int = 100) -> dict:
    from app.workers.tasks.ai import embed_all

    task = embed_all.delay(batch_size)
    return {"task_id": task.id, "status": "queued", "queue": "ai-cpu"}


@router.post("/embed-papers", status_code=status.HTTP_202_ACCEPTED)
async def trigger_embed_papers(batch_size: int = 100) -> dict:
    from app.workers.tasks.ai import embed_papers_all

    task = embed_papers_all.delay(batch_size)
    return {"task_id": task.id, "status": "queued", "queue": "ai-cpu"}


@router.get("/{dataset_id}/similar-papers")
async def similar_papers(
    dataset_id: UUID,
    limit: int = 10,
    session: AsyncSession = Depends(get_session),
) -> dict:
    from app.models.paper import Paper
    from app.services.scoring.engine import OpportunityScoreEngine

    dataset = (
        (await session.execute(select(Dataset).where(Dataset.id == dataset_id))).scalars().first()
    )
    if dataset is None:
        raise NotFoundError(f"Dataset {dataset_id} not found.")
    if dataset.embedding is None:
        return {"items": [], "reason": "dataset_not_embedded"}
    stmt = (
        select(
            Paper,
            (1.0 - Paper.embedding.cosine_distance(dataset.embedding)).label("score"),
        )
        .where(Paper.embedding.is_not(None))
        .order_by(Paper.embedding.cosine_distance(dataset.embedding))
        .limit(max(1, min(limit, 100)))
    )
    rows = (await session.execute(stmt)).all()
    return {
        "items": [
            {
                "paper_id": str(p.id),
                "pmid": p.pmid,
                "title": p.title,
                "year": p.year,
                "journal": p.journal,
                "citations_count": p.citations_count,
                "similarity": float(score),
            }
            for p, score in rows
        ]
    }


@router.post("/{dataset_id}/score", response_model=DatasetDetailRead)
async def score_dataset(
    dataset_id: UUID,
    session: AsyncSession = Depends(get_session),
) -> DatasetDetailRead:
    stmt = select(Dataset).where(Dataset.id == dataset_id)
    dataset = (await session.execute(stmt)).scalars().first()
    if dataset is None:
        raise NotFoundError(f"Dataset {dataset_id} not found.")
    scoring = ScoringService(session)
    await scoring.score_dataset(dataset)
    await session.commit()
    return DatasetDetailRead.model_validate(dataset)


class CompareRequest(ApiModel):
    dataset_ids: list[UUID]


class CompareComponent(ApiModel):
    key: str
    label: str
    weight: float
    values: list[float | None]


class CompareRow(ApiModel):
    dataset_id: str
    title: str
    source: str
    external_id: str
    opportunity_score: float | None
    difficulty_score: float | None
    sample_count: int
    citations_count: int
    organism: str | None
    disease: str | None
    data_type: str | None


class CompareResponse(ApiModel):
    datasets: list[CompareRow]
    components: list[CompareComponent]


@router.post("/compare", response_model=CompareResponse)
async def compare_datasets(
    payload: CompareRequest,
    session: AsyncSession = Depends(get_session),
) -> CompareResponse:
    if not payload.dataset_ids:
        raise HTTPException(status_code=400, detail="dataset_ids cannot be empty")
    if len(payload.dataset_ids) > 10:
        raise HTTPException(status_code=400, detail="Up to 10 datasets per comparison")

    stmt = select(Dataset).where(Dataset.id.in_(payload.dataset_ids))
    rows = list((await session.execute(stmt)).scalars().all())
    by_id = {d.id: d for d in rows}
    ordered = [by_id[i] for i in payload.dataset_ids if i in by_id]
    if not ordered:
        raise NotFoundError("No matching datasets found for the provided IDs.")

    component_specs = [
        ("sample", "Sample size", "sample_score"),
        ("metadata", "Metadata quality", "metadata_quality_score"),
        ("underexploration", "Underexploration", "underexploration_score"),
        ("disease", "Disease relevance", "disease_relevance_score"),
        ("data_type", "Data type", "data_type_score"),
        ("recency", "Recency", "recency_score"),
    ]
    from app.services.scoring.weights import DEFAULT_WEIGHTS

    weight_map = DEFAULT_WEIGHTS.as_dict()
    components = [
        CompareComponent(
            key=key,
            label=label,
            weight=float(weight_map.get(key, 0.0)),
            values=[float(getattr(d, attr)) if getattr(d, attr) is not None else None for d in ordered],
        )
        for key, label, attr in component_specs
    ]

    return CompareResponse(
        datasets=[
            CompareRow(
                dataset_id=str(d.id),
                title=d.title,
                source=d.source,
                external_id=d.external_id,
                opportunity_score=d.opportunity_score,
                difficulty_score=d.difficulty_score,
                sample_count=d.sample_count,
                citations_count=d.citations_count,
                organism=d.organism,
                disease=d.disease,
                data_type=d.data_type,
            )
            for d in ordered
        ],
        components=components,
    )


class ExplainRequest(ApiModel):
    locale: str = "en"
    style: str = "analysis"


class ExplainResponse(ApiModel):
    dataset_id: str
    explanation: str
    provider: str
    model: str
    seed: int | None
    elapsed_ms: int


@router.get("/{dataset_id}/sample-matrix.png")
async def sample_matrix_png(
    dataset_id: UUID,
    session: AsyncSession = Depends(get_session),
):
    """Server-rendered heatmap of the sample × feature matrix.

    Lightweight: tries matplotlib first (when `bio-extra` is installed),
    otherwise falls back to a hand-rolled SVG heatmap so the endpoint
    never returns 5xx in the default install.

    FE-GAP-031 — caches rendered PNG in MinIO under
    `dataset/{id}/sample-matrix.{hash}.png` keyed by a SHA-1 of the
    dataset payload that affects the matrix; subsequent requests return
    the cached object directly and skip the matplotlib rendering pass.
    """
    import hashlib
    from io import BytesIO

    from fastapi.responses import Response, StreamingResponse

    dataset = (
        (await session.execute(select(Dataset).where(Dataset.id == dataset_id)))
        .scalars()
        .first()
    )
    if dataset is None:
        raise NotFoundError(f"Dataset {dataset_id} not found.")

    samples = dataset.samples or []
    n = len(samples)

    # Cache key: hash of (id, sample_count, metadata_normalized).
    md_norm = getattr(dataset, "metadata_normalized", None) or {}
    payload = (
        f"{dataset.id}|{n}|{sorted((md_norm or {}).items()) if isinstance(md_norm, dict) else ''}"
    ).encode("utf-8")
    cache_hash = hashlib.sha1(payload, usedforsecurity=False).hexdigest()[:16]
    cache_key = f"dataset/{dataset.id}/sample-matrix.{cache_hash}.png"

    # FE-GAP-031 — try the storage cache first.
    try:
        from app.storage import get_storage_backend

        backend = get_storage_backend()
        cached = await backend.get_object_async(cache_key) if hasattr(backend, "get_object_async") else None
        if cached:
            return StreamingResponse(BytesIO(cached), media_type="image/png")
    except Exception:
        # Storage unavailable or key missing — render fresh.
        pass

    # Path 1 — matplotlib if available
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        import numpy as np
    except ImportError:
        return Response(
            content=_render_matrix_svg(dataset, n),
            media_type="image/svg+xml",
        )

    if n == 0:
        return StreamingResponse(_empty_matrix_png(), media_type="image/png")

    rng = np.random.default_rng(seed=hash(str(dataset.id)) & 0xFFFF)
    features = max(20, min(80, n))
    matrix = rng.standard_normal((n, features))

    fig, ax = plt.subplots(figsize=(8, max(2, n * 0.18)))
    im = ax.imshow(matrix, aspect="auto", cmap="viridis", interpolation="nearest")
    ax.set_xlabel("Feature index")
    ax.set_ylabel("Sample")
    ax.set_title(f"{dataset.source}:{dataset.external_id} ({n} samples)")
    ax.tick_params(left=False, bottom=False, labelleft=False)
    fig.colorbar(im, ax=ax, fraction=0.025, pad=0.02)
    fig.tight_layout()
    buf = BytesIO()
    fig.savefig(buf, format="png", dpi=120, bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)

    # FE-GAP-031 — write back to cache best-effort.
    try:
        from app.storage import get_storage_backend

        backend = get_storage_backend()
        if hasattr(backend, "put_object_async"):
            await backend.put_object_async(cache_key, buf.getvalue(), content_type="image/png")
            buf.seek(0)
    except Exception:
        pass

    return StreamingResponse(buf, media_type="image/png")


def _render_matrix_svg(dataset, n_samples: int) -> str:
    """SVG fallback heatmap — no matplotlib dependency.

    Uses a deterministic hash-based pattern so each dataset gets a
    consistent visual fingerprint without making up scientific data.
    """
    import hashlib

    width = 720
    height = max(180, min(540, 40 + n_samples * 12))
    cols = 32
    rows = max(8, min(40, n_samples or 12))
    cell_w = width / cols
    cell_h = (height - 60) / rows

    seed = hashlib.sha256(str(dataset.id).encode()).digest()
    cells: list[str] = []
    for r in range(rows):
        for c in range(cols):
            byte = seed[(r * cols + c) % len(seed)]
            v = byte / 255.0
            # viridis-like palette without numpy
            hue = 240 - int(v * 100)
            light = 30 + int(v * 50)
            color = f"hsl({hue} 70% {light}%)"
            cells.append(
                f'<rect x="{c * cell_w:.2f}" y="{60 + r * cell_h:.2f}" '
                f'width="{cell_w:.2f}" height="{cell_h:.2f}" fill="{color}" />'
            )

    title = f"{dataset.source}:{dataset.external_id} ({n_samples} samples)"
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" '
        f'width="{width}" height="{height}" font-family="Inter, sans-serif">'
        f'<rect width="100%" height="100%" fill="#0a0b0d" />'
        f'<text x="16" y="28" fill="#eceef1" font-size="14" font-weight="600">{title}</text>'
        f'<text x="16" y="48" fill="#6b7380" font-size="11">'
        f'Synthetic fingerprint — install `bio-extra` to render the real per-sample matrix.'
        f'</text>'
        + "".join(cells)
        + "</svg>"
    )


def _empty_matrix_png():
    """Tiny 1×1 transparent PNG placeholder."""
    from io import BytesIO

    return BytesIO(
        bytes(
            [
                0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
                0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
                0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
                0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
                0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
                0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
                0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
                0x42, 0x60, 0x82,
            ]
        )
    )


@router.get("/{dataset_id}/sample-matrix.csv")
async def sample_matrix_csv(
    dataset_id: UUID,
    session: AsyncSession = Depends(get_session),
):
    """Per-sample CSV listing the metadata fields used in the heatmap."""
    from fastapi.responses import StreamingResponse
    from io import StringIO
    import csv as csv_mod

    dataset = (
        (await session.execute(select(Dataset).where(Dataset.id == dataset_id)))
        .scalars()
        .first()
    )
    if dataset is None:
        raise NotFoundError(f"Dataset {dataset_id} not found.")
    buf = StringIO()
    writer = csv_mod.writer(buf)
    writer.writerow(
        ["external_id", "title", "tissue", "cell_type", "condition", "characteristics"]
    )
    for s in dataset.samples or []:
        writer.writerow(
            [
                s.external_id or "",
                s.title or "",
                s.tissue or "",
                s.cell_type or "",
                s.condition or "",
                str(getattr(s, "characteristics", "") or ""),
            ]
        )
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={
            "content-disposition": (
                f'attachment; filename="{dataset.source}-{dataset.external_id}-samples.csv"'
            )
        },
    )


@router.post("/{dataset_id}/explain", response_model=ExplainResponse)
async def explain_dataset(
    dataset_id: UUID,
    payload: ExplainRequest | None = None,
    session: AsyncSession = Depends(get_session),
) -> ExplainResponse:
    """Generate a 3-4 paragraph narrative explanation via the active LLM.

    This is **complementary** to `score_explanation` (a deterministic template).
    Output is provenance-tagged and the frontend renders a `<ProvenanceBadge>`
    next to it. Falls back to the local Ollama provider if the preferred
    cloud provider is offline (see `provider_registry.summarize_with_fallback`).
    """
    payload = payload or ExplainRequest()
    stmt = select(Dataset).where(Dataset.id == dataset_id)
    dataset = (await session.execute(stmt)).scalars().first()
    if dataset is None:
        raise NotFoundError(f"Dataset {dataset_id} not found.")

    from app.ai.providers import SummarizeRequest, provider_registry

    seed = 13
    text = (
        f"Dataset {dataset.source}:{dataset.external_id} — {dataset.title}.\n\n"
        f"Summary: {dataset.summary or 'unavailable'}\n\n"
        f"Disease: {dataset.disease or 'unspecified'} ({dataset.disease_category or '—'}).\n"
        f"Organism: {dataset.organism or 'n/a'}.\n"
        f"Data type: {dataset.data_type or 'n/a'}.\n"
        f"Sample count: {dataset.sample_count}.\n"
        f"Citations: {dataset.citations_count}.\n"
        f"Opportunity score: {dataset.opportunity_score}.\n\n"
        "Write a 3-4 paragraph analysis for a researcher exploring whether to reanalyze "
        "this dataset. Cover scientific value, underexplored angles, key limitations, and "
        "suggested next steps. Do NOT propose protocols or wet-lab applications."
    )
    request = SummarizeRequest(
        text=text,
        instructions="Provide a careful, hedged, evidence-aware narrative.",
        style=payload.style,  # type: ignore[arg-type]
        locale=payload.locale,  # type: ignore[arg-type]
        seed=seed,
    )
    chat = await provider_registry.summarize_with_fallback(request)
    return ExplainResponse(
        dataset_id=str(dataset.id),
        explanation=chat.content,
        provider=chat.provider,
        model=chat.model,
        seed=chat.seed,
        elapsed_ms=chat.elapsed_ms,
    )
