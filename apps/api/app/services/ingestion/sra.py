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

logger = structlog.get_logger("metaomix.ingestion.sra")

NCBI_EUTILS_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"


@dataclass(slots=True)
class SRARecord:
    accession: str
    study_accession: str | None
    bioproject: str | None
    title: str
    summary: str | None
    organism: str | None
    sample_count: int
    library_strategy: str | None
    library_source: str | None
    instrument: str | None
    total_spots: int
    total_bases: int
    publication_date: str | None
    pubmed_ids: list[str] = field(default_factory=list)
    geo_accessions: list[str] = field(default_factory=list)
    raw: dict[str, Any] = field(default_factory=dict)


class SRAClient:
    """SRA via NCBI E-utilities `sra` and `gds` databases.

    pysradb-equivalent functionality through pure async HTTP — no SQLite blob
    download, fully cohesive with the existing GEOClient.
    """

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

    async def __aenter__(self) -> SRAClient:
        return self

    async def __aexit__(self, *_: Any) -> None:
        await self.close()

    def _params(self, **extra: Any) -> dict[str, Any]:
        p: dict[str, Any] = {"tool": self.tool, "retmode": "json"}
        if self.email:
            p["email"] = self.email
        if self.api_key:
            p["api_key"] = self.api_key
        p.update({k: v for k, v in extra.items() if v is not None})
        return p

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
                f"NCBI SRA call failed: {exc}",
                details={
                    "path": path,
                    "params": {k: v for k, v in params.items() if k != "api_key"},
                },
                cause=exc,
            ) from exc
        return response.json()

    async def search(self, term: str, *, max_results: int = 100) -> list[str]:
        data = await self._get_json(
            "/esearch.fcgi",
            self._params(db="sra", term=term, retmax=max_results, sort="relevance"),
        )
        return list(data.get("esearchresult", {}).get("idlist", []))

    async def summary(self, ids: list[str]) -> list[SRARecord]:
        if not ids:
            return []
        data = await self._get_json(
            "/esummary.fcgi",
            self._params(db="sra", id=",".join(ids)),
        )
        result = data.get("result", {})
        uids = result.get("uids", [])
        records: list[SRARecord] = []
        for uid in uids:
            row = result.get(uid, {})
            records.append(self._parse_summary(uid, row))
        return records

    async def link_pubmed(self, sra_uids: list[str]) -> dict[str, list[str]]:
        if not sra_uids:
            return {}
        data = await self._get_json(
            "/elink.fcgi",
            self._params(
                dbfrom="sra",
                db="pubmed",
                id=",".join(sra_uids),
                cmd="neighbor",
            ),
        )
        out: dict[str, list[str]] = {}
        for linkset in data.get("linksets", []):
            ids = [str(x) for x in linkset.get("ids", [])]
            link_ids: list[str] = []
            for sub in linkset.get("linksetdbs", []):
                if sub.get("linkname") in ("sra_pubmed",):
                    link_ids.extend(str(x) for x in sub.get("links", []))
            if ids:
                out[ids[0]] = link_ids
        return out

    async def link_gds(self, sra_uids: list[str]) -> dict[str, list[str]]:
        """Cross-reference SRA UIDs to GEO Series accessions (GSE)."""
        if not sra_uids:
            return {}
        data = await self._get_json(
            "/elink.fcgi",
            self._params(
                dbfrom="sra",
                db="gds",
                id=",".join(sra_uids),
                cmd="neighbor",
            ),
        )
        out: dict[str, list[str]] = {}
        all_gds_uids: list[str] = []
        per_sra: dict[str, list[str]] = {}
        for linkset in data.get("linksets", []):
            ids = [str(x) for x in linkset.get("ids", [])]
            gds: list[str] = []
            for sub in linkset.get("linksetdbs", []):
                if sub.get("linkname") in ("sra_gds",):
                    gds.extend(str(x) for x in sub.get("links", []))
            if ids:
                per_sra[ids[0]] = gds
                all_gds_uids.extend(gds)

        accession_map = await self._gds_uids_to_accessions(sorted(set(all_gds_uids)))
        for sra_uid, gds_uids in per_sra.items():
            out[sra_uid] = sorted({accession_map[u] for u in gds_uids if u in accession_map})
        return out

    async def _gds_uids_to_accessions(self, uids: list[str]) -> dict[str, str]:
        if not uids:
            return {}
        data = await self._get_json(
            "/esummary.fcgi",
            self._params(db="gds", id=",".join(uids)),
        )
        result = data.get("result", {})
        out: dict[str, str] = {}
        for uid in result.get("uids", []):
            row = result.get(uid, {})
            acc = row.get("accession")
            if acc:
                out[uid] = acc
        return out

    async def fetch_term(
        self,
        term: str,
        *,
        max_results: int = 100,
        with_links: bool = True,
    ) -> list[SRARecord]:
        ids = await self.search(term, max_results=max_results)
        if not ids:
            return []
        records = await self.summary(ids)
        if not with_links:
            return records

        pubmed_map = await self.link_pubmed(ids)
        gds_map = await self.link_gds(ids)

        for rec in records:
            uid = rec.raw.get("uid", "")
            if uid in pubmed_map:
                rec.pubmed_ids = pubmed_map[uid]
            if uid in gds_map:
                rec.geo_accessions = gds_map[uid]
        return records

    @staticmethod
    def _parse_summary(uid: str, row: dict[str, Any]) -> SRARecord:
        # NCBI SRA esummary returns nested ExpXml/RunXml as opaque XML strings.
        # We use the structured top-level fields and parse minimal XML safely.
        run_acc = row.get("runs") or row.get("run") or ""
        run_accession = ""
        if isinstance(run_acc, str) and "<Run" in run_acc:
            from xml.etree import ElementTree as ET

            try:
                root = ET.fromstring(f"<root>{run_acc}</root>")
                runs = list(root.iter("Run"))
                if runs:
                    run_accession = runs[0].attrib.get("acc", "") or ""
            except ET.ParseError:
                run_accession = ""

        exp_xml = row.get("expxml") or ""
        study_acc: str | None = None
        bioproject: str | None = None
        title = row.get("title") or ""
        organism = None
        instrument = None
        library_strategy = None
        library_source = None
        sample_id = None
        if isinstance(exp_xml, str) and exp_xml:
            from xml.etree import ElementTree as ET

            try:
                root = ET.fromstring(f"<root>{exp_xml}</root>")
                study = root.find(".//Study")
                if study is not None:
                    study_acc = study.attrib.get("acc")
                bp = root.find(".//Bioproject")
                if bp is not None and bp.text:
                    bioproject = bp.text.strip()
                t = root.find(".//Summary/Title")
                if t is not None and t.text:
                    title = t.text.strip()
                org = root.find(".//Organism")
                if org is not None:
                    organism = org.attrib.get("ScientificName") or org.text
                plat = root.find(".//Platform")
                if plat is not None:
                    instrument = plat.attrib.get("instrument_model") or plat.text
                lib = root.find(".//Library_descriptor")
                if lib is not None:
                    ls = lib.find("LIBRARY_STRATEGY")
                    if ls is not None and ls.text:
                        library_strategy = ls.text.strip()
                    src = lib.find("LIBRARY_SOURCE")
                    if src is not None and src.text:
                        library_source = src.text.strip()
                samp = root.find(".//Sample")
                if samp is not None:
                    sample_id = samp.attrib.get("acc")
            except ET.ParseError:
                pass

        accession = run_accession or row.get("accession") or f"SRA{uid}"
        sample_count = int(row.get("samples") or 1)
        total_spots = int(row.get("total_spots") or 0)
        total_bases = int(row.get("total_bases") or 0)

        record_raw = dict(row)
        record_raw["uid"] = uid
        record_raw["sample_id"] = sample_id

        return SRARecord(
            accession=accession,
            study_accession=study_acc,
            bioproject=bioproject,
            title=title.strip(),
            summary=(row.get("expxml_summary") or "").strip() or None,
            organism=(organism or "").strip() or None,
            sample_count=sample_count,
            library_strategy=library_strategy,
            library_source=library_source,
            instrument=instrument,
            total_spots=total_spots,
            total_bases=total_bases,
            publication_date=row.get("createdate") or row.get("updatedate"),
            raw=record_raw,
        )
