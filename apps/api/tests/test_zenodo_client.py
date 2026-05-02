from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.services.ingestion.zenodo import ZenodoClient

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_zenodo_search_parses_records(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://zenodo.org/api/records").mock(
        return_value=httpx.Response(
            200,
            json={
                "hits": {
                    "hits": [
                        {
                            "id": 12345,
                            "metadata": {
                                "title": "Open biomarker dataset",
                                "doi": "10.5281/zenodo.12345",
                                "description": "An open dataset for COVID biomarkers.",
                                "keywords": ["COVID-19", "biomarker", "human"],
                                "creators": [{"name": "Curie, Marie"}],
                                "communities": [{"id": "covid-19"}],
                                "publication_date": "2022-05-12",
                                "upload_type": "dataset",
                                "resource_type": {"type": "dataset"},
                                "license": {"id": "CC-BY-4.0"},
                                "related_identifiers": [
                                    {
                                        "identifier": "10.1234/related",
                                        "relation": "isSupplementTo",
                                        "scheme": "doi",
                                    }
                                ],
                            },
                            "files": [
                                {
                                    "size": 1024,
                                    "links": {"self": "https://zenodo.org/file"},
                                }
                            ],
                            "links": {"self_html": "https://zenodo.org/record/12345"},
                        }
                    ]
                }
            },
        )
    )

    async with ZenodoClient() as client:
        records = await client.search("biomarker")

    assert len(records) == 1
    rec = records[0]
    assert rec.record_id == "12345"
    assert rec.doi == "10.5281/zenodo.12345"
    assert "COVID-19" in rec.keywords
    assert rec.communities == ["covid-19"]
    assert rec.creators == ["Curie, Marie"]
    assert rec.files_count == 1
    assert rec.size_bytes == 1024
    assert rec.related_identifiers[0]["relation"] == "isSupplementTo"


@pytest.mark.asyncio
async def test_zenodo_fetch_term_paginates(respx_mock: respx.MockRouter) -> None:
    page1 = [{"id": i, "metadata": {"title": f"r{i}"}, "files": []} for i in range(50)]
    page2 = [{"id": 50 + i, "metadata": {"title": f"r{50 + i}"}, "files": []} for i in range(20)]
    respx_mock.get("https://zenodo.org/api/records").mock(
        side_effect=[
            httpx.Response(200, json={"hits": {"hits": page1}}),
            httpx.Response(200, json={"hits": {"hits": page2}}),
        ]
    )

    async with ZenodoClient() as client:
        records = await client.fetch_term("rna", max_results=70)

    assert len(records) == 70


@pytest.mark.asyncio
async def test_zenodo_handles_429(respx_mock: respx.MockRouter) -> None:
    from app.errors import ExternalServiceError

    respx_mock.get("https://zenodo.org/api/records").mock(
        side_effect=[httpx.Response(429), httpx.Response(429), httpx.Response(429)]
    )

    async with ZenodoClient() as client:
        with pytest.raises(ExternalServiceError):
            await client.search("anything")
