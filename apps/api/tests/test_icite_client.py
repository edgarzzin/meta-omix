from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.services.ingestion.icite import ICiteClient

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_icite_fetch_parses_records(respx_mock: respx.MockRouter) -> None:
    respx_mock.get("https://icite.od.nih.gov/api/pubs").mock(
        return_value=httpx.Response(
            200,
            json={
                "data": [
                    {
                        "pmid": 100,
                        "citation_count": 12,
                        "relative_citation_ratio": 1.4,
                        "is_research_article": True,
                    },
                    {
                        "pmid": 101,
                        "citation_count": 0,
                        "relative_citation_ratio": None,
                        "is_research_article": False,
                    },
                ]
            },
        )
    )

    client = ICiteClient()
    try:
        records = await client.fetch(["100", "101"])
    finally:
        await client.close()

    assert records["100"].citations_count == 12
    assert records["100"].relative_citation_ratio == 1.4
    assert records["101"].citations_count == 0


@pytest.mark.asyncio
async def test_icite_empty_list_short_circuits() -> None:
    client = ICiteClient()
    try:
        records = await client.fetch([])
    finally:
        await client.close()
    assert records == {}


@pytest.mark.asyncio
async def test_icite_handles_failure(respx_mock: respx.MockRouter) -> None:
    from app.errors import ExternalServiceError

    respx_mock.get("https://icite.od.nih.gov/api/pubs").mock(side_effect=[httpx.Response(500)] * 4)

    client = ICiteClient()
    try:
        with pytest.raises(ExternalServiceError):
            await client.fetch(["100"])
    finally:
        await client.close()
