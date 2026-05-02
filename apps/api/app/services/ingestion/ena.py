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

logger = structlog.get_logger("metaomix.ingestion.ena")

ENA_PORTAL_BASE = "https://www.ebi.ac.uk/ena/portal/api"
ENA_BROWSER_BASE = "https://www.ebi.ac.uk/ena/browser/api"


@dataclass(slots=True)
class ENARecord:
    accession: str
    study_accession: str | None
    bioproject: str | None
    title: str
    description: str | None
    organism: str | None
    sample_count: int
    library_strategy: str | None
    library_source: str | None
    instrument: str | None
    center_name: str | None
    publication_date: str | None
    pubmed_ids: list[str] = field(default_factory=list)
    raw: dict[str, Any] = field(default_factory=dict)


_PRJ_FIELDS = (
    "study_accession",
    "study_alias",
    "study_title",
    "study_name",
    "study_description",
    "scientific_name",
    "tax_id",
    "center_name",
    "first_public",
    "last_updated",
    "bioproject",
)

_RUN_FIELDS = (
    "experiment_accession",
    "study_accession",
    "sample_accession",
    "library_strategy",
    "library_source",
    "instrument_model",
    "scientific_name",
    "experiment_title",
    "experiment_alias",
    "first_public",
)


class ENAClient:
    """Client for the ENA Portal API.

    https://www.ebi.ac.uk/ena/portal/api/

    Supports project (PRJEB/PRJNA) and experiment (ERX/SRX) accessions, plus
    free-text search via the `search` endpoint with `query=` filters.
    """

    def __init__(
        self,
        *,
        base_url: str | None = None,
        rate_per_second: float = 5.0,
    ) -> None:
        self._base = (base_url or ENA_PORTAL_BASE).rstrip("/")
        self._bucket = TokenBucket(rate_per_second=rate_per_second, capacity=rate_per_second)
        self._client = httpx.AsyncClient(
            base_url=self._base,
            timeout=httpx.Timeout(60.0, connect=15.0),
            headers={"user-agent": "metaomix/0.1.0 (+https://metaomix.org)"},
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> ENAClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        await self.close()

    async def _get_json(self, path: str, params: dict[str, Any]) -> Any:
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
                    response = await self._client.get(path, params=params)
                    if response.status_code == 429:
                        raise httpx.ReadTimeout("rate limited", request=response.request)
                    response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ExternalServiceError(
                f"ENA call failed: {exc}",
                details={"path": path, "params": params},
                cause=exc,
            ) from exc
        if not response.content:
            return []
        return response.json()

    async def fetch_project(self, accession: str) -> ENARecord | None:
        rows = await self._get_json(
            "/filereport",
            {
                "result": "study",
                "accession": accession,
                "fields": ",".join(_PRJ_FIELDS),
                "format": "json",
            },
        )
        if not rows:
            return None
        sample_rows = await self._get_json(
            "/filereport",
            {
                "result": "read_run",
                "accession": accession,
                "fields": ",".join(_RUN_FIELDS),
                "format": "json",
                "limit": 5000,
            },
        )
        sample_rows = sample_rows or []
        record = self._parse_project(rows[0], sample_rows)
        return record

    async def fetch_experiment(self, accession: str) -> ENARecord | None:
        rows = await self._get_json(
            "/filereport",
            {
                "result": "read_experiment",
                "accession": accession,
                "fields": ",".join(_RUN_FIELDS + ("study_title", "study_accession")),
                "format": "json",
            },
        )
        if not rows:
            return None
        return self._parse_experiment(rows[0])

    async def search(self, term: str, *, max_results: int = 50) -> list[ENARecord]:
        # ENA portal search returns project-level results for free-text queries.
        rows = await self._get_json(
            "/search",
            {
                "result": "study",
                "query": f'study_title="*{term}*" OR study_description="*{term}*"',
                "fields": ",".join(_PRJ_FIELDS),
                "format": "json",
                "limit": max(1, min(max_results, 1000)),
            },
        )
        if not rows:
            return []
        out: list[ENARecord] = []
        for row in rows:
            try:
                rec = self._parse_project(row, sample_rows=[])
            except Exception:  # noqa: BLE001
                continue
            out.append(rec)
        return out

    async def fetch_term(
        self,
        term: str,
        *,
        max_results: int = 50,
    ) -> list[ENARecord]:
        if term.startswith(("PRJEB", "PRJNA", "PRJDB")):
            single = await self.fetch_project(term)
            return [single] if single else []
        if term.startswith(("ERX", "SRX", "DRX")):
            single = await self.fetch_experiment(term)
            return [single] if single else []
        return await self.search(term, max_results=max_results)

    @staticmethod
    def _parse_project(row: dict[str, Any], sample_rows: list[dict[str, Any]]) -> ENARecord:
        accession = row.get("study_accession") or row.get("accession") or ""
        title = (row.get("study_title") or row.get("study_name") or "").strip()
        description = (row.get("study_description") or "").strip() or None
        organism = (row.get("scientific_name") or "").strip() or None
        center = (row.get("center_name") or "").strip() or None
        bioproject = row.get("bioproject")
        first_public = row.get("first_public")
        sample_count = len({r.get("sample_accession") for r in sample_rows if r.get("sample_accession")})
        library_strategy: str | None = None
        library_source: str | None = None
        instrument: str | None = None
        if sample_rows:
            library_strategy = sample_rows[0].get("library_strategy") or None
            library_source = sample_rows[0].get("library_source") or None
            instrument = sample_rows[0].get("instrument_model") or None
        raw_payload = {
            "study": row,
            "samples_preview": sample_rows[:50],
        }
        return ENARecord(
            accession=accession,
            study_accession=accession,
            bioproject=bioproject,
            title=title,
            description=description,
            organism=organism,
            sample_count=sample_count or 0,
            library_strategy=library_strategy,
            library_source=library_source,
            instrument=instrument,
            center_name=center,
            publication_date=first_public,
            raw=raw_payload,
        )

    @staticmethod
    def _parse_experiment(row: dict[str, Any]) -> ENARecord:
        accession = row.get("experiment_accession") or row.get("accession") or ""
        title = (row.get("experiment_title") or row.get("experiment_alias") or "").strip()
        return ENARecord(
            accession=accession,
            study_accession=row.get("study_accession"),
            bioproject=None,
            title=title,
            description=row.get("study_title"),
            organism=row.get("scientific_name") or None,
            sample_count=1,
            library_strategy=row.get("library_strategy") or None,
            library_source=row.get("library_source") or None,
            instrument=row.get("instrument_model") or None,
            center_name=None,
            publication_date=row.get("first_public"),
            raw=row,
        )
