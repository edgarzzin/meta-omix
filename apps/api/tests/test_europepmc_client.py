from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.services.ingestion.europepmc import EuropePMCClient

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_europepmc_search_parses_articles(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://www.ebi.ac.uk/europepmc/webservices/rest/search").mock(
        return_value=httpx.Response(
            200,
            json={
                "resultList": {
                    "result": [
                        {
                            "pmid": "12345",
                            "pmcid": "PMC9999",
                            "doi": "10.1234/x",
                            "title": "An article",
                            "abstractText": "Long abstract",
                            "journalTitle": "Journal X",
                            "pubYear": "2022",
                            "authorString": "Curie M, Einstein A",
                            "meshHeadingList": {
                                "meshHeading": [
                                    {"descriptorName": "Biomarker"},
                                    {"descriptorName": "Disease"},
                                ]
                            },
                            "citedByCount": 14,
                        }
                    ]
                }
            },
        )
    )

    async with EuropePMCClient() as client:
        records = await client.search("biomarker")

    assert len(records) == 1
    r = records[0]
    assert r.pmid == "12345"
    assert r.pmcid == "PMC9999"
    assert r.year == 2022
    assert r.authors == ["Curie M", "Einstein A"]
    assert "Biomarker" in r.mesh_terms
    assert r.citations_count == 14


@pytest.mark.asyncio
async def test_europepmc_to_pubmed_records(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://www.ebi.ac.uk/europepmc/webservices/rest/search").mock(
        return_value=httpx.Response(
            200,
            json={
                "resultList": {
                    "result": [
                        {
                            "pmid": "1",
                            "title": "A",
                            "pubYear": "2020",
                            "authorString": "Foo F",
                        },
                        {
                            "pmid": "2",
                            "title": "B",
                            "pubYear": "2021",
                            "authorString": "Bar B",
                        },
                    ]
                }
            },
        )
    )

    async with EuropePMCClient() as client:
        records = await client.to_pubmed_records(["1", "2"])

    assert {r.pmid for r in records} == {"1", "2"}
