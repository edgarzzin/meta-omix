from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.services.ingestion.geo import GEOClient

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_geo_search_returns_id_list(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi").mock(
        return_value=httpx.Response(
            200,
            json={"esearchresult": {"idlist": ["200", "201"]}},
        )
    )

    client = GEOClient()
    try:
        ids = await client.search("alzheimer")
    finally:
        await client.close()
    assert ids == ["200", "201"]


@pytest.mark.asyncio
async def test_geo_summary_parses_records(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi").mock(
        return_value=httpx.Response(
            200,
            json={
                "result": {
                    "uids": ["200"],
                    "200": {
                        "accession": "GSE12345",
                        "title": "Alzheimer brain RNA-seq",
                        "summary": "We sequenced 100 samples...",
                        "n_samples": 100,
                        "taxon": "Homo sapiens",
                        "gpl_list": [{"title": "Illumina"}],
                        "pdat": "2022/01/15",
                        "pubmedids": [123, 124],
                    },
                }
            },
        )
    )

    client = GEOClient()
    try:
        records = await client.summary(["200"])
    finally:
        await client.close()
    assert len(records) == 1
    rec = records[0]
    assert rec.accession == "GSE12345"
    assert rec.sample_count == 100
    assert rec.organism == "Homo sapiens"
    assert "123" in rec.pubmed_ids


@pytest.mark.asyncio
async def test_geo_propagates_429(respx_mock: respx.MockRouter) -> None:
    from app.errors import ExternalServiceError

    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi").mock(
        side_effect=[httpx.Response(429)] * 4
    )

    client = GEOClient()
    try:
        with pytest.raises(ExternalServiceError):
            await client.search("term")
    finally:
        await client.close()
