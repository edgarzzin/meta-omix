from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.errors import ExternalServiceError
from app.services.ingestion.expression_atlas import (
    GXA_BASE,
    ExpressionAtlasClient,
)

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_gxa_search_filters(respx_mock: respx.MockRouter) -> None:
    payload = {
        "experiments": [
            {
                "experimentAccession": "E-MTAB-100",
                "experimentDescription": "Alzheimer brain expression",
                "species": "Homo sapiens",
                "experimentType": "RNASEQ_MRNA_BASELINE",
                "technologyType": "RNA-seq",
                "numberOfAssays": 24,
                "experimentalFactors": ["age", "disease"],
                "loadDate": "2023-01-15",
            },
            {
                "experimentAccession": "E-MTAB-200",
                "experimentDescription": "Mouse pancreas",
                "species": "Mus musculus",
                "experimentType": "RNASEQ_MRNA_BASELINE",
                "technologyType": "RNA-seq",
                "numberOfAssays": 12,
                "experimentalFactors": ["tissue"],
                "loadDate": "2022-06-01",
            },
        ]
    }
    respx_mock.get(f"{GXA_BASE}/json/experiments").mock(
        return_value=httpx.Response(200, json=payload)
    )

    async with ExpressionAtlasClient() as client:
        rows = await client.search("alzheimer", max_results=10)
    assert len(rows) == 1
    assert rows[0].accession == "E-MTAB-100"
    assert rows[0].sample_count == 24
    assert rows[0].raw_files_url is not None


@pytest.mark.asyncio
async def test_gxa_fetch_experiment(respx_mock: respx.MockRouter) -> None:
    respx_mock.get(f"{GXA_BASE}/json/experiments/E-MTAB-100").mock(
        return_value=httpx.Response(
            200,
            json={
                "experiment": {
                    "description": "Alzheimer brain expression",
                    "species": "Homo sapiens",
                    "experimentType": "RNASEQ_MRNA_BASELINE",
                    "technologyType": "RNA-seq",
                    "numberOfAssays": 24,
                    "experimentalFactors": ["age", "disease"],
                    "loadDate": "2023-01-15",
                }
            },
        )
    )
    async with ExpressionAtlasClient() as client:
        rec = await client.fetch_experiment("E-MTAB-100")
    assert rec is not None
    assert rec.organism == "Homo sapiens"
    assert rec.sample_count == 24


@pytest.mark.asyncio
async def test_gxa_handles_429(respx_mock: respx.MockRouter) -> None:
    respx_mock.get(f"{GXA_BASE}/json/experiments").mock(
        side_effect=[httpx.Response(429), httpx.Response(429), httpx.Response(429)]
    )
    async with ExpressionAtlasClient() as client:
        with pytest.raises(ExternalServiceError):
            await client.list_experiments()
