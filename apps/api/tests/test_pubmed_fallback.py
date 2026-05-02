from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.services.ingestion.pubmed import PubMedClient

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_pubmed_falls_back_to_europepmc_on_429(
    respx_mock: respx.MockRouter,
) -> None:
    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi").mock(
        side_effect=[
            httpx.Response(429),
            httpx.Response(429),
            httpx.Response(429),
        ]
    )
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
                        }
                    ]
                }
            },
        )
    )

    client = PubMedClient(enable_europepmc_fallback=True)
    try:
        records = await client.fetch(["1"])
    finally:
        await client.close()
    assert len(records) == 1
    assert records[0].pmid == "1"


@pytest.mark.asyncio
async def test_pubmed_no_fallback_propagates_error(
    respx_mock: respx.MockRouter,
) -> None:
    from app.errors import ExternalServiceError

    respx_mock.get("https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi").mock(
        side_effect=[httpx.Response(429)] * 4
    )

    client = PubMedClient(enable_europepmc_fallback=False)
    try:
        with pytest.raises(ExternalServiceError):
            await client.fetch(["1"])
    finally:
        await client.close()
