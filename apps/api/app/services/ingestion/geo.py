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
from app.services.ingestion.rate_limit import TokenBucket

logger = structlog.get_logger("metaomix.ingestion.geo")

NCBI_EUTILS_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"


@dataclass(slots=True)
class GEORecord:
    accession: str
    title: str
    summary: str | None
    organism: str | None
    sample_count: int
    platform: str | None
    publication_date: str | None
    pubmed_ids: list[str] = field(default_factory=list)
    raw: dict[str, Any] = field(default_factory=dict)


class GEOClient:
    def __init__(
        self,
        *,
        api_key: str | None = None,
        email: str | None = None,
        tool: str | None = None,
    ) -> None:
        self.api_key = api_key or settings.ncbi_api_key
        self.email = email or settings.ncbi_email
        self.tool = tool or settings.ncbi_tool_name
        rate = settings.ncbi_authed_rate_limit if self.api_key else settings.ncbi_default_rate_limit
        self._bucket = TokenBucket(rate_per_second=rate, capacity=rate)
        self._client = httpx.AsyncClient(
            base_url=NCBI_EUTILS_BASE,
            timeout=httpx.Timeout(60.0, connect=15.0),
            headers={
                "user-agent": f"metaomix/0.1.0 (+mailto:{self.email})"
                if self.email
                else "metaomix/0.1.0",
            },
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> GEOClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        await self.close()

    def _params(self, **extra: Any) -> dict[str, Any]:
        p = {"tool": self.tool, "retmode": "json"}
        if self.email:
            p["email"] = self.email
        if self.api_key:
            p["api_key"] = self.api_key
        p.update({k: v for k, v in extra.items() if v is not None})
        return p

    async def _get(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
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
                f"NCBI E-utilities call failed: {exc}",
                details={
                    "path": path,
                    "params": {k: v for k, v in params.items() if k != "api_key"},
                },
                cause=exc,
            ) from exc
        return response.json()

    async def search(self, term: str, *, max_results: int = 100) -> list[str]:
        data = await self._get(
            "/esearch.fcgi",
            self._params(db="gds", term=term, retmax=max_results, sort="relevance"),
        )
        return list(data.get("esearchresult", {}).get("idlist", []))

    async def summary(self, ids: list[str]) -> list[GEORecord]:
        if not ids:
            return []
        data = await self._get(
            "/esummary.fcgi",
            self._params(db="gds", id=",".join(ids)),
        )
        result = data.get("result", {})
        uids = result.get("uids", [])
        records: list[GEORecord] = []
        for uid in uids:
            row = result.get(uid, {})
            accession = row.get("accession") or f"GDS{uid}"
            samples = int(row.get("n_samples") or 0)
            organism = (row.get("taxon") or "").split(";")[0].strip() or None
            platform = ", ".join(p.get("title", "") for p in row.get("gpl_list", [])) or None
            pubmed_ids = [str(pid) for pid in row.get("pubmedids", []) if str(pid).strip()]
            records.append(
                GEORecord(
                    accession=accession,
                    title=row.get("title", "").strip(),
                    summary=row.get("summary", "").strip() or None,
                    organism=organism,
                    sample_count=samples,
                    platform=platform,
                    publication_date=row.get("pdat"),
                    pubmed_ids=pubmed_ids,
                    raw=row,
                )
            )
        return records

    async def fetch_term(self, term: str, *, max_results: int = 100) -> list[GEORecord]:
        ids = await self.search(term, max_results=max_results)
        return await self.summary(ids)
