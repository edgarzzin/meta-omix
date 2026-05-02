"""Sources status endpoint — FE-GAP-024.

Aggregates per-source health from three signals:

1. Datasets table — `records_total` (count grouped by `source`) and `last_sync`
   (max `updated_at`).
2. Audit logs — `error_rate_24h` derived from `audit_logs` rows in the last
   24h whose event starts with `ingestion.` and `success=False`.
3. Circuit breaker registry — `circuit_open` for the live breaker state.

The tier classification (Tier 1/2/3) lives in this module because it is a
product decision (not a data fact). Promoting a source between tiers requires
an ADR amendment (see ADR-0003).
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

from fastapi import APIRouter, Depends
from sqlalchemy import and_, func, select

from app.db.session import get_session
from app.models.audit import AuditLog
from app.models.dataset import Dataset
from app.schemas.common import ApiModel
from app.services.ingestion.circuit_breaker import breaker_registry

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/sources", tags=["sources"])


SOURCE_TIERS: dict[str, int] = {
    "GEO": 1,
    "PubMed": 1,
    "iCite": 1,
    "SRA": 2,
    "Zenodo": 2,
    "EuropePMC": 2,
    "ENA": 3,
    "HCA": 3,
    "ExpressionAtlas": 3,
    "OpenTargets": 3,
}

SOURCE_DESCRIPTIONS: dict[str, str] = {
    "GEO": "NCBI Gene Expression Omnibus",
    "PubMed": "NCBI PubMed",
    "iCite": "NIH iCite citations",
    "SRA": "NCBI Sequence Read Archive",
    "Zenodo": "Zenodo open data",
    "EuropePMC": "Europe PubMed Central",
    "ENA": "European Nucleotide Archive",
    "HCA": "Human Cell Atlas Data Portal",
    "ExpressionAtlas": "EBI Expression Atlas",
    "OpenTargets": "Open Targets associations",
}


class SourceStatusItem(ApiModel):
    name: str
    tier: int
    description: str
    healthy: bool
    last_sync: datetime | None
    records_total: int
    error_rate_24h: float
    circuit_open: bool


@router.get("/status", response_model=list[SourceStatusItem])
async def sources_status(
    session: AsyncSession = Depends(get_session),
) -> list[SourceStatusItem]:
    cutoff = datetime.now(UTC) - timedelta(hours=24)

    # 1) records_total + last_sync per source from `datasets`.
    dataset_rows = (
        await session.execute(
            select(
                Dataset.source,
                func.count().label("records_total"),
                func.max(Dataset.updated_at).label("last_sync"),
            ).group_by(Dataset.source)
        )
    ).all()
    by_source = {
        row.source: (int(row.records_total), row.last_sync) for row in dataset_rows
    }

    # 2) success/failure counts in the last 24h per source from audit_logs.
    audit_rows = (
        await session.execute(
            select(
                AuditLog.target_id,
                AuditLog.success,
                func.count().label("count"),
            )
            .where(
                and_(
                    AuditLog.event.like("ingestion.%"),
                    AuditLog.created_at >= cutoff,
                    AuditLog.target_type == "source",
                )
            )
            .group_by(AuditLog.target_id, AuditLog.success)
        )
    ).all()
    err_by_source: dict[str, dict[str, int]] = {}
    for row in audit_rows:
        if row.target_id is None:
            continue
        bucket = err_by_source.setdefault(row.target_id, {"ok": 0, "fail": 0})
        bucket["ok" if row.success else "fail"] += int(row.count)

    # 3) live circuit-breaker snapshot.
    breaker_snapshot = {entry["source"]: entry for entry in breaker_registry.snapshot()}

    out: list[SourceStatusItem] = []
    for name, tier in sorted(SOURCE_TIERS.items(), key=lambda kv: (kv[1], kv[0])):
        records_total, last_sync = by_source.get(name, (0, None))
        bucket = err_by_source.get(name, {"ok": 0, "fail": 0})
        total = bucket["ok"] + bucket["fail"]
        error_rate = bucket["fail"] / total if total > 0 else 0.0
        circuit_open = bool(breaker_snapshot.get(name, {}).get("open", False))
        healthy = not circuit_open and error_rate < 0.5
        out.append(
            SourceStatusItem(
                name=name,
                tier=tier,
                description=SOURCE_DESCRIPTIONS.get(name, name),
                healthy=healthy,
                last_sync=last_sync,
                records_total=records_total,
                error_rate_24h=round(error_rate, 4),
                circuit_open=circuit_open,
            )
        )
    return out
