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

logger = structlog.get_logger("metaomix.ingestion.zenodo")


@dataclass(slots=True)
class ZenodoRecord:
    record_id: str
    doi: str | None
    title: str
    description: str | None
    keywords: list[str]
    creators: list[str]
    communities: list[str]
    publication_date: str | None
    upload_type: str | None
    resource_type: str | None
    license_id: str | None
    files_count: int
    size_bytes: int
    download_url: str | None
    landing_url: str
    related_identifiers: list[dict[str, str]] = field(default_factory=list)
    raw: dict[str, Any] = field(default_factory=dict)


class ZenodoClient:
    """Client for the public Zenodo records API.

    https://developers.zenodo.org/#records
    """

    def __init__(
        self,
        *,
        token: str | None = None,
        base_url: str | None = None,
    ) -> None:
        self._token = token
        self._base_url = (base_url or settings.zenodo_base_url).rstrip("/")
        self._bucket = TokenBucket(rate_per_second=2.0, capacity=2.0)
        headers = {"user-agent": "metaomix/0.1.0 (+https://metaomix.org)"}
        if self._token:
            headers["authorization"] = f"Bearer {self._token}"
        self._client = httpx.AsyncClient(
            base_url=self._base_url,
            timeout=httpx.Timeout(60.0, connect=15.0),
            headers=headers,
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def __aenter__(self) -> ZenodoClient:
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
                f"Zenodo call failed: {exc}",
                details={"path": path, "params": params},
                cause=exc,
            ) from exc
        return response.json()

    async def search(
        self,
        query: str,
        *,
        size: int = 50,
        page: int = 1,
        type_filter: str | None = "dataset",
        community: str | None = None,
        sort: str = "bestmatch",
    ) -> list[ZenodoRecord]:
        params: dict[str, Any] = {
            "q": query,
            "size": min(size, 100),
            "page": page,
            "sort": sort,
        }
        if type_filter:
            params["type"] = type_filter
        if community:
            params["communities"] = community

        data = await self._get_json("/records", params)
        hits = data.get("hits", {}).get("hits", [])
        return [self._parse(hit) for hit in hits]

    async def fetch_term(
        self,
        term: str,
        *,
        max_results: int = 100,
        type_filter: str | None = "dataset",
    ) -> list[ZenodoRecord]:
        records: list[ZenodoRecord] = []
        page = 1
        page_size = min(50, max_results)
        while len(records) < max_results:
            chunk = await self.search(
                term,
                size=page_size,
                page=page,
                type_filter=type_filter,
            )
            if not chunk:
                break
            records.extend(chunk)
            if len(chunk) < page_size:
                break
            page += 1
        return records[:max_results]

    @staticmethod
    def _parse(hit: dict[str, Any]) -> ZenodoRecord:
        meta = hit.get("metadata", {}) or {}
        creators_data = meta.get("creators", []) or []
        creators = [
            (c.get("name") or "").strip() for c in creators_data if (c.get("name") or "").strip()
        ]
        keywords = [k.strip() for k in (meta.get("keywords") or []) if k and k.strip()]
        communities_meta = meta.get("communities", []) or []
        communities = [
            (c.get("id") or "").strip() for c in communities_meta if (c.get("id") or "").strip()
        ]
        files = hit.get("files", []) or []
        size_bytes = sum(int(f.get("size") or 0) for f in files)
        download_url = files[0].get("links", {}).get("self") if files else None

        related = []
        for rel in meta.get("related_identifiers", []) or []:
            ident = (rel.get("identifier") or "").strip()
            if ident:
                related.append(
                    {
                        "identifier": ident,
                        "relation": (rel.get("relation") or "").strip(),
                        "scheme": (rel.get("scheme") or "").strip(),
                    }
                )

        record_id = str(hit.get("id") or hit.get("conceptrecid") or "")
        landing = (hit.get("links", {}) or {}).get("self_html") or ""
        if not landing and record_id:
            landing = f"https://zenodo.org/record/{record_id}"

        return ZenodoRecord(
            record_id=record_id,
            doi=meta.get("doi") or hit.get("doi"),
            title=(meta.get("title") or "").strip(),
            description=(meta.get("description") or "").strip() or None,
            keywords=keywords,
            creators=creators,
            communities=communities,
            publication_date=meta.get("publication_date"),
            upload_type=meta.get("upload_type"),
            resource_type=(meta.get("resource_type") or {}).get("type"),
            license_id=(meta.get("license") or {}).get("id"),
            files_count=len(files),
            size_bytes=size_bytes,
            download_url=download_url,
            landing_url=landing,
            related_identifiers=related,
            raw=hit,
        )
