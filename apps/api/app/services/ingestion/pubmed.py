from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any
from xml.etree import ElementTree as ET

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

logger = structlog.get_logger("metaomix.ingestion.pubmed")

NCBI_EUTILS_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"


@dataclass(slots=True)
class PubMedRecord:
    pmid: str
    title: str
    abstract: str | None
    journal: str | None
    year: int | None
    authors: list[str] = field(default_factory=list)
    mesh_terms: list[str] = field(default_factory=list)
    doi: str | None = None


class PubMedClient:
    def __init__(
        self,
        *,
        api_key: str | None = None,
        email: str | None = None,
        tool: str | None = None,
        enable_europepmc_fallback: bool = True,
    ) -> None:
        self.api_key = api_key or settings.ncbi_api_key
        self.email = email or settings.ncbi_email
        self.tool = tool or settings.ncbi_tool_name
        self.enable_europepmc_fallback = enable_europepmc_fallback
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

    def _params(self, **extra: Any) -> dict[str, Any]:
        p = {"tool": self.tool}
        if self.email:
            p["email"] = self.email
        if self.api_key:
            p["api_key"] = self.api_key
        p.update({k: v for k, v in extra.items() if v is not None})
        return p

    async def _get_text(self, path: str, params: dict[str, Any]) -> str:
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
            raise ExternalServiceError(f"PubMed call failed: {exc}", cause=exc) from exc
        return response.text

    async def fetch(self, pmids: list[str]) -> list[PubMedRecord]:
        if not pmids:
            return []
        params = self._params(db="pubmed", id=",".join(pmids), retmode="xml")
        try:
            xml_text = await self._get_text("/efetch.fcgi", params)
            return self._parse(xml_text)
        except ExternalServiceError as exc:
            if self.enable_europepmc_fallback and _is_rate_limit_error(exc):
                logger.warning(
                    "ncbi_rate_limited_falling_back_to_europepmc",
                    pmid_count=len(pmids),
                )
                return await self._fetch_via_europepmc(pmids)
            raise

    async def _fetch_via_europepmc(self, pmids: list[str]) -> list[PubMedRecord]:
        from app.services.ingestion.europepmc import EuropePMCClient

        client = EuropePMCClient()
        try:
            return await client.to_pubmed_records(pmids)
        finally:
            await client.close()

    @staticmethod
    def _parse(xml_text: str) -> list[PubMedRecord]:
        records: list[PubMedRecord] = []
        try:
            root = ET.fromstring(xml_text)
        except ET.ParseError as exc:
            logger.warning("pubmed_xml_parse_error", error=str(exc))
            return []
        for article in root.iter("PubmedArticle"):
            pmid_node = article.find(".//PMID")
            if pmid_node is None or not (pmid_node.text or "").strip():
                continue
            pmid = pmid_node.text.strip()

            title = "".join(t for t in article.findtext(".//ArticleTitle", default="") or "")
            abstract_parts = [
                (n.text or "").strip() for n in article.findall(".//Abstract/AbstractText")
            ]
            abstract = " ".join(p for p in abstract_parts if p) or None

            journal = article.findtext(".//Journal/Title")
            year = None
            year_node = article.find(".//Journal/JournalIssue/PubDate/Year")
            if year_node is not None and (year_node.text or "").isdigit():
                year = int(year_node.text)
            else:
                medline = article.findtext(".//Journal/JournalIssue/PubDate/MedlineDate")
                if medline:
                    digits = "".join(c for c in medline[:4] if c.isdigit())
                    if len(digits) == 4:
                        year = int(digits)

            authors: list[str] = []
            for author in article.findall(".//Author"):
                last = author.findtext("LastName") or ""
                fore = author.findtext("ForeName") or ""
                if last:
                    authors.append(f"{last} {fore}".strip())

            mesh = [
                (m.text or "").strip()
                for m in article.findall(".//MeshHeading/DescriptorName")
                if (m.text or "").strip()
            ]

            doi = None
            for node in article.findall(".//ArticleId"):
                if node.attrib.get("IdType") == "doi":
                    doi = (node.text or "").strip() or None
                    break

            records.append(
                PubMedRecord(
                    pmid=pmid,
                    title=title.strip(),
                    abstract=abstract,
                    journal=(journal or "").strip() or None,
                    year=year,
                    authors=authors,
                    mesh_terms=mesh,
                    doi=doi,
                )
            )
        return records


def _is_rate_limit_error(exc: ExternalServiceError) -> bool:
    cause = exc.cause
    if isinstance(cause, httpx.HTTPStatusError):
        return cause.response.status_code == 429
    return isinstance(cause, httpx.ReadTimeout)
