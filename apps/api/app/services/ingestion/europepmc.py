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

from app.config import settings
from app.errors import ExternalServiceError
from app.services.ingestion.pubmed import PubMedRecord
from app.services.ingestion.rate_limit import TokenBucket

logger = structlog.get_logger("metaomix.ingestion.europepmc")


@dataclass(slots=True)
class EuropePMCRecord:
    pmid: str | None
    pmcid: str | None
    doi: str | None
    title: str
    abstract: str | None
    journal: str | None
    year: int | None
    authors: list[str]
    mesh_terms: list[str] = field(default_factory=list)
    citations_count: int = 0


class EuropePMCClient:
    """Europe PMC REST client used as a fallback when NCBI E-utilities rate-limits.

    Docs: https://europepmc.org/RestfulWebService
    """

    def __init__(self, *, base_url: str | None = None) -> None:
        self._base_url = (base_url or settings.europepmc_base_url).rstrip("/")
        self._bucket = TokenBucket(rate_per_second=5.0, capacity=5.0)
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            timeout=httpx.Timeout(60.0, connect=15.0),
            headers={
                "user-agent": "metaomix/0.1.0 (+https://metaomix.org)",
                "accept": "application/json",
            },
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> EuropePMCClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        await self.close()

    async def _get_json(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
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
                f"Europe PMC call failed: {exc}",
                details={"path": path, "params": params},
                cause=exc,
            ) from exc
        return response.json()

    async def search(
        self,
        query: str,
        *,
        result_type: str = "core",
        page_size: int = 50,
    ) -> list[EuropePMCRecord]:
        data = await self._get_json(
            "/search",
            {
                "query": query,
                "format": "json",
                "resultType": result_type,
                "pageSize": min(page_size, 100),
            },
        )
        items = (data.get("resultList") or {}).get("result", []) or []
        return [self._parse(item) for item in items]

    async def fetch_pmids(self, pmids: list[str]) -> list[EuropePMCRecord]:
        if not pmids:
            return []
        query = " OR ".join(f"EXT_ID:{p} AND SRC:MED" for p in pmids)
        return await self.search(query, page_size=len(pmids))

    async def to_pubmed_records(self, pmids: list[str]) -> list[PubMedRecord]:
        records = await self.fetch_pmids(pmids)
        return [self._to_pubmed_record(r) for r in records if r.pmid]

    @staticmethod
    def _parse(item: dict[str, Any]) -> EuropePMCRecord:
        pmid = (item.get("pmid") or "").strip() or None
        pmcid = (item.get("pmcid") or "").strip() or None
        doi = (item.get("doi") or "").strip() or None
        title = (item.get("title") or "").strip()
        abstract = (item.get("abstractText") or "").strip() or None
        journal = (item.get("journalTitle") or "").strip() or None

        year_raw = item.get("pubYear")
        year: int | None
        try:
            year = int(year_raw) if year_raw else None
        except (TypeError, ValueError):
            year = None

        author_string = (item.get("authorString") or "").strip()
        if author_string:
            authors = [a.strip() for a in author_string.split(",") if a.strip()]
        else:
            authors = []
            for a in (item.get("authorList") or {}).get("author", []) or []:
                last = (a.get("lastName") or "").strip()
                fore = (a.get("firstName") or "").strip()
                if last:
                    authors.append(f"{last} {fore}".strip())

        mesh_terms: list[str] = []
        for mh in (item.get("meshHeadingList") or {}).get("meshHeading", []) or []:
            descriptor = (mh.get("descriptorName") or "").strip()
            if descriptor:
                mesh_terms.append(descriptor)

        cites = item.get("citedByCount") or 0
        try:
            citations_count = int(cites)
        except (TypeError, ValueError):
            citations_count = 0

        return EuropePMCRecord(
            pmid=pmid,
            pmcid=pmcid,
            doi=doi,
            title=title,
            abstract=abstract,
            journal=journal,
            year=year,
            authors=authors,
            mesh_terms=mesh_terms,
            citations_count=citations_count,
        )

    @staticmethod
    def _to_pubmed_record(record: EuropePMCRecord) -> PubMedRecord:
        return PubMedRecord(
            pmid=record.pmid or "",
            title=record.title,
            abstract=record.abstract,
            journal=record.journal,
            year=record.year,
            authors=record.authors,
            mesh_terms=record.mesh_terms,
            doi=record.doi,
        )
