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

logger = structlog.get_logger("metaomix.ingestion.hca")

AZUL_BASE = "https://service.azul.data.humancellatlas.org"


@dataclass(slots=True)
class HCARecord:
    project_uuid: str
    title: str
    short_name: str | None
    description: str | None
    organism: str | None
    organ: list[str]
    disease: list[str]
    library_construction: list[str]
    sample_count: int
    cell_count: int
    publication_dois: list[str]
    publications: list[dict[str, Any]] = field(default_factory=list)
    landing_url: str = ""
    raw: dict[str, Any] = field(default_factory=dict)


class HCADataPortalClient:
    """Client for the HCA Data Portal Azul service.

    https://service.azul.data.humancellatlas.org/

    Retrieves single-cell project metadata and exposes per-project sample
    counts, donor counts, organ types and library strategies for downstream
    enrichment of `Dataset.metadata_normalized`.
    """

    def __init__(
        self,
        *,
        base_url: str | None = None,
        rate_per_second: float = 4.0,
    ) -> None:
        self._base = (base_url or AZUL_BASE).rstrip("/")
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

    async def __aenter__(self) -> HCADataPortalClient:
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
                f"HCA call failed: {exc}",
                details={"path": path, "params": params},
                cause=exc,
            ) from exc
        if not response.content:
            return {}
        return response.json()

    async def fetch_project(self, project_uuid: str) -> HCARecord | None:
        data = await self._get_json(f"/index/projects/{project_uuid}")
        if not data:
            return None
        return self._parse(data)

    async def search(
        self,
        term: str,
        *,
        max_results: int = 25,
    ) -> list[HCARecord]:
        params = {
            "size": max(1, min(max_results, 100)),
            "filters": '{"projectId":{"is":[]}}',
        }
        data = await self._get_json("/index/projects", params=params)
        hits = data.get("hits") or []
        needle = term.lower()
        out: list[HCARecord] = []
        for hit in hits:
            try:
                rec = self._parse(hit)
            except Exception:  # noqa: BLE001
                continue
            if (
                needle in (rec.title or "").lower()
                or needle in (rec.short_name or "").lower()
                or any(needle in d.lower() for d in rec.disease)
                or any(needle in o.lower() for o in rec.organ)
            ):
                out.append(rec)
            if len(out) >= max_results:
                break
        return out

    async def fetch_term(
        self,
        term: str,
        *,
        max_results: int = 25,
    ) -> list[HCARecord]:
        # UUIDs are 36 chars with dashes
        if len(term) == 36 and term.count("-") == 4:
            single = await self.fetch_project(term)
            return [single] if single else []
        return await self.search(term, max_results=max_results)

    def _parse(self, payload: dict[str, Any]) -> HCARecord:
        # Both /projects/{uuid} and /projects (search) wrap project data the
        # same way: a list of `projects` plus `samples`, `donorOrganisms`,
        # `cellSuspensions`, etc.
        projects = payload.get("projects") or [payload]
        project = projects[0] if projects else {}
        project_uuid = project.get("projectId") or payload.get("entryId") or ""
        title = (project.get("projectTitle") or project.get("project_title") or "").strip()
        short_name = project.get("projectShortname") or project.get("project_short_name")
        description = project.get("projectDescription")
        publications = project.get("publications") or []
        pub_dois = [
            (p.get("doi") or "").strip()
            for p in publications
            if (p.get("doi") or "").strip()
        ]
        donors = payload.get("donorOrganisms") or []
        organism = None
        if donors:
            spec = donors[0].get("genusSpecies") or []
            organism = (spec[0] if spec else None) or None
        samples = payload.get("samples") or []
        organ_set: set[str] = set()
        disease_set: set[str] = set()
        for s in samples:
            for o in s.get("organ") or []:
                if isinstance(o, str) and o:
                    organ_set.add(o)
            for d in s.get("disease") or []:
                if isinstance(d, str) and d:
                    disease_set.add(d)
        for d in donors:
            for dis in d.get("disease") or []:
                if isinstance(dis, str) and dis:
                    disease_set.add(dis)

        cell_susp = payload.get("cellSuspensions") or []
        cell_count = 0
        if cell_susp:
            cc = cell_susp[0].get("totalCells") or 0
            cell_count = int(cc or 0)
        protocols = payload.get("protocols") or []
        library_constructions: list[str] = []
        for p in protocols:
            for lc in p.get("libraryConstructionApproach") or []:
                if isinstance(lc, str) and lc:
                    library_constructions.append(lc)
        sample_count = sum(int(s.get("totalCells") or 0) for s in samples) or len(samples)
        landing = f"https://data.humancellatlas.org/explore/projects/{project_uuid}"
        return HCARecord(
            project_uuid=project_uuid,
            title=title,
            short_name=short_name,
            description=description,
            organism=organism,
            organ=sorted(organ_set),
            disease=sorted(disease_set),
            library_construction=library_constructions,
            sample_count=sample_count,
            cell_count=cell_count,
            publication_dois=pub_dois,
            publications=publications,
            landing_url=landing,
            raw=payload,
        )
