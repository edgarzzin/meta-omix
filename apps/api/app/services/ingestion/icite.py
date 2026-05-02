from __future__ import annotations

from dataclasses import dataclass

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

logger = structlog.get_logger("metaomix.ingestion.icite")


@dataclass(slots=True)
class ICiteRecord:
    pmid: str
    citations_count: int
    relative_citation_ratio: float | None
    is_research_article: bool


class ICiteClient:
    def __init__(self) -> None:
        self._client = httpx.AsyncClient(
            base_url=settings.icite_base_url,
            timeout=httpx.Timeout(30.0, connect=15.0),
            headers={"user-agent": "metaomix/0.1.0"},
        )
        self._bucket = TokenBucket(rate_per_second=4.0, capacity=4.0)

    async def close(self) -> None:
        await self._client.aclose()

    async def fetch(self, pmids: list[str]) -> dict[str, ICiteRecord]:
        if not pmids:
            return {}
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
                    r = await self._client.get(
                        "/pubs",
                        params={"pmids": ",".join(pmids), "format": "json"},
                    )
                    r.raise_for_status()
        except httpx.HTTPError as exc:
            raise ExternalServiceError(f"iCite call failed: {exc}", cause=exc) from exc

        data = r.json().get("data", [])
        records: dict[str, ICiteRecord] = {}
        for row in data:
            pmid = str(row.get("pmid"))
            records[pmid] = ICiteRecord(
                pmid=pmid,
                citations_count=int(row.get("citation_count") or 0),
                relative_citation_ratio=row.get("relative_citation_ratio"),
                is_research_article=bool(row.get("is_research_article", False)),
            )
        return records
