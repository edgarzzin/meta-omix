from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.services.ingestion.sra import SRAClient

if TYPE_CHECKING:
    import respx

SRA_SEARCH_RESPONSE = {"esearchresult": {"idlist": ["100001", "100002"]}}

SRA_SUMMARY_RESPONSE = {
    "result": {
        "uids": ["100001"],
        "100001": {
            "accession": "SRR1234567",
            "samples": "12",
            "total_spots": "100000",
            "total_bases": "10000000",
            "createdate": "2022-01-01",
            "expxml": (
                "<Summary><Title>RNA-seq of mouse hippocampus</Title></Summary>"
                '<Submitter acc="SRA12"/>'
                '<Organism ScientificName="Mus musculus"/>'
                "<Library_descriptor>"
                "<LIBRARY_STRATEGY>RNA-Seq</LIBRARY_STRATEGY>"
                "<LIBRARY_SOURCE>TRANSCRIPTOMIC</LIBRARY_SOURCE>"
                "</Library_descriptor>"
                '<Platform instrument_model="Illumina HiSeq 2500">ILLUMINA</Platform>'
                '<Sample acc="SRS12345"/>'
                '<Study acc="SRP00100"/>'
            ),
            "runs": '<Run acc="SRR1234567"/>',
        },
    }
}

SRA_LINK_PUBMED = {
    "linksets": [
        {
            "ids": ["100001"],
            "linksetdbs": [
                {"linkname": "sra_pubmed", "links": ["555111", "555222"]},
            ],
        }
    ]
}

SRA_LINK_GDS = {
    "linksets": [
        {
            "ids": ["100001"],
            "linksetdbs": [
                {"linkname": "sra_gds", "links": ["200300"]},
            ],
        }
    ]
}

GDS_SUMMARY_RESPONSE = {
    "result": {
        "uids": ["200300"],
        "200300": {"accession": "GSE111111"},
    }
}


@pytest.mark.asyncio
async def test_sra_search_returns_uid_list(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi").mock(
        return_value=httpx.Response(200, json=SRA_SEARCH_RESPONSE)
    )

    async with SRAClient() as client:
        ids = await client.search("alzheimer")

    assert ids == ["100001", "100002"]


@pytest.mark.asyncio
async def test_sra_summary_parses_expxml(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi").mock(
        return_value=httpx.Response(200, json=SRA_SUMMARY_RESPONSE)
    )

    async with SRAClient() as client:
        records = await client.summary(["100001"])

    assert len(records) == 1
    r = records[0]
    assert r.accession == "SRR1234567"
    assert r.organism == "Mus musculus"
    assert r.library_strategy == "RNA-Seq"
    assert r.library_source == "TRANSCRIPTOMIC"
    assert r.instrument == "Illumina HiSeq 2500"
    assert r.study_accession == "SRP00100"
    assert r.total_spots == 100000
    assert r.title == "RNA-seq of mouse hippocampus"


@pytest.mark.asyncio
async def test_sra_fetch_term_links_pubmed_and_gds(
    respx_mock: respx.MockRouter,
) -> None:
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi").mock(
        return_value=httpx.Response(200, json=SRA_SEARCH_RESPONSE)
    )
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi").mock(
        side_effect=[
            httpx.Response(200, json=SRA_SUMMARY_RESPONSE),
            httpx.Response(200, json=GDS_SUMMARY_RESPONSE),
        ]
    )
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/elink.fcgi").mock(
        side_effect=[
            httpx.Response(200, json=SRA_LINK_PUBMED),
            httpx.Response(200, json=SRA_LINK_GDS),
        ]
    )

    async with SRAClient() as client:
        records = await client.fetch_term("alzheimer", max_results=2)

    assert len(records) == 1
    r = records[0]
    assert "555111" in r.pubmed_ids
    assert r.geo_accessions == ["GSE111111"]


@pytest.mark.asyncio
async def test_sra_search_propagates_429(respx_mock: respx.MockRouter) -> None:
    from app.errors import ExternalServiceError

    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi").mock(
        side_effect=[
            httpx.Response(429),
            httpx.Response(429),
            httpx.Response(429),
        ]
    )

    async with SRAClient() as client:
        with pytest.raises(ExternalServiceError):
            await client.search("term")
