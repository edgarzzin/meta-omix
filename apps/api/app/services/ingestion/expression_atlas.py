from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

import httpx
import structlog
from tenacity import (
    AsyncRetrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from app.errors import ExternalServiceError
from app.services.ingestion.rate_limit import TokenBucket

logger = structlog.get_logger("metaomix.ingestion.expression_atlas")

GXA_BASE = "https://www.ebi.ac.uk/gxa"


@dataclass(slots=True)
class ExpressionAtlasRecord:
    accession: str
    title: str
    description: str | None
    organism: str | None
    experiment_type: str | None
    technology_type: str | None
    sample_count: int
    assay_count: int
    factors: list[str]
    raw_files_url: str | None
    landing_url: str
    publication_date: str | None
    raw: dict[str, Any] = field(default_factory=dict)


class ExpressionAtlasClient:
    """Client for the EBI Expression Atlas REST API.

    The Atlas exposes JSON at `/gxa/json/experiments` for the global catalog
    and `/gxa/experiments/{accession}` for individual studies. Bulk RNA-seq
    matrices are at `/gxa/experiments-content/<accession>/static/data`.
    """

    def __init__(
        self,
        *,
        base_url: str | None = None,
        rate_per_second: float = 4.0,
    ) -> None:
        self._base = (base_url or GXA_BASE).rstrip("/")
        self._bucket = TokenBucket(rate_per_second=rate_per_second, capacity=rate_per_second)
        self._client = httpx.AsyncClient(
            base_url=self._base,
            timeout=httpx.Timeout(60.0, connect=15.0),
            headers={
                "user-agent": "metaomix/0.1.0 (+https://metaomix.org)",
                "accept": "application/json",
            },
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> ExpressionAtlasClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        await self.close()

    async def _get_json(self, path: str, params: dict[str, Any] | None = None) -> Any:
        await self._bucket.take()
        try:
            async for attempt in AsyncRetrying(
                retry=retry_if_exception_type(
                    (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError)
                ),
                wait=wait_exponential(multiplier=1, min=1, max=8),
                stop=stop_after_attempt(3),
                reraise=True,
            ):
                with attempt:
                    response = await self._client.get(path, params=params or {})
                    if response.status_code == 429:
                        raise httpx.ReadTimeout("rate limited", request=response.request)
                    response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ExternalServiceError(
                f"Expression Atlas call failed: {exc}",
                details={"path": path, "params": params},
                cause=exc,
            ) from exc
        if not response.content:
            return {}
        return response.json()

    async def list_experiments(self) -> list[ExpressionAtlasRecord]:
        data = await self._get_json("/json/experiments")
        items = data.get("experiments") or data.get("aaData") or data
        if not isinstance(items, list):
            return []
        return [self._parse_listing(row) for row in items]

    async def fetch_experiment(self, accession: str) -> ExpressionAtlasRecord | None:
        data = await self._get_json(f"/json/experiments/{accession}")
        if not data:
            return None
        return self._parse_detail(accession, data)

    async def search(
        self,
        term: str,
        *,
        max_results: int = 50,
    ) -> list[ExpressionAtlasRecord]:
        all_records = await self.list_experiments()
        if not all_records:
            return []
        needle = term.lower()
        matched = [
            rec
            for rec in all_records
            if needle in (rec.title or "").lower()
            or needle in (rec.description or "").lower()
            or any(needle in f.lower() for f in rec.factors)
            or needle in (rec.organism or "").lower()
        ]
        return matched[:max_results]

    async def fetch_term(
        self,
        term: str,
        *,
        max_results: int = 50,
    ) -> list[ExpressionAtlasRecord]:
        if term.startswith(("E-", "E_")):
            single = await self.fetch_experiment(term)
            return [single] if single else []
        return await self.search(term, max_results=max_results)

    def _parse_listing(self, row: dict[str, Any]) -> ExpressionAtlasRecord:
        accession = row.get("experimentAccession") or row.get("accession") or ""
        title = (row.get("experimentDescription") or row.get("description") or "").strip()
        organism = (row.get("species") or "").strip() or None
        exp_type = row.get("experimentType")
        tech = row.get("technologyType")
        sample_count = int(row.get("numberOfAssays") or row.get("numAssays") or 0)
        assay_count = int(row.get("numberOfAssays") or 0)
        factors = list(row.get("experimentalFactors") or [])
        landing = f"{self._base}/experiments/{accession}"
        raw_files = f"{self._base}/experiments-content/{accession}/static/data"
        load_date = row.get("loadDate") or row.get("lastUpdate")
        return ExpressionAtlasRecord(
            accession=accession,
            title=title,
            description=row.get("description"),
            organism=organism,
            experiment_type=exp_type,
            technology_type=tech,
            sample_count=sample_count,
            assay_count=assay_count,
            factors=factors,
            raw_files_url=raw_files,
            landing_url=landing,
            publication_date=load_date,
            raw=row,
        )

    def _parse_detail(self, accession: str, data: dict[str, Any]) -> ExpressionAtlasRecord:
        meta = data.get("experiment") or data
        title = (meta.get("description") or meta.get("experimentDescription") or "").strip()
        organism = (meta.get("species") or "").strip() or None
        factors = list(meta.get("experimentalFactors") or [])
        sample_count = int(meta.get("numberOfAssays") or 0)
        landing = f"{self._base}/experiments/{accession}"
        raw_files = f"{self._base}/experiments-content/{accession}/static/data"
        return ExpressionAtlasRecord(
            accession=accession,
            title=title,
            description=meta.get("description"),
            organism=organism,
            experiment_type=meta.get("experimentType"),
            technology_type=meta.get("technologyType"),
            sample_count=sample_count,
            assay_count=sample_count,
            factors=factors,
            raw_files_url=raw_files,
            landing_url=landing,
            publication_date=meta.get("loadDate"),
            raw=data,
        )
