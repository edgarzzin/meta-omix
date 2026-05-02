from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.errors import ExternalServiceError
from app.services.ingestion.ena import ENA_PORTAL_BASE, ENAClient

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_ena_fetch_project_combines_study_and_runs(
    respx_mock: respx.MockRouter,
) -> None:
    project_payload = [
        {
            "study_accession": "PRJEB12345",
            "study_title": "Single-cell atlas of mouse cortex",
            "study_description": "Comprehensive scRNA-seq.",
            "scientific_name": "Mus musculus",
            "tax_id": "10090",
            "center_name": "EBI",
            "first_public": "2024-03-01",
            "bioproject": "PRJEB12345",
        }
    ]
    runs_payload = [
        {
            "experiment_accession": "ERX111",
            "study_accession": "PRJEB12345",
            "sample_accession": "SAMEA999",
            "library_strategy": "RNA-Seq",
            "library_source": "TRANSCRIPTOMIC SINGLE CELL",
            "instrument_model": "Illumina NovaSeq 6000",
            "scientific_name": "Mus musculus",
            "experiment_title": "Run 1",
            "experiment_alias": "r1",
            "first_public": "2024-03-01",
        },
        {
            "experiment_accession": "ERX112",
            "study_accession": "PRJEB12345",
            "sample_accession": "SAMEA1000",
            "library_strategy": "RNA-Seq",
            "library_source": "TRANSCRIPTOMIC SINGLE CELL",
            "instrument_model": "Illumina NovaSeq 6000",
            "scientific_name": "Mus musculus",
            "experiment_title": "Run 2",
            "experiment_alias": "r2",
            "first_public": "2024-03-01",
        },
    ]
    route = respx_mock.get(f"{ENA_PORTAL_BASE}/filereport").mock(
        side_effect=[
            httpx.Response(200, json=project_payload),
            httpx.Response(200, json=runs_payload),
        ]
    )

    async with ENAClient() as client:
        record = await client.fetch_project("PRJEB12345")

    assert route.call_count == 2
    assert record is not None
    assert record.accession == "PRJEB12345"
    assert record.organism == "Mus musculus"
    assert record.sample_count == 2
    assert record.library_strategy == "RNA-Seq"
    assert record.bioproject == "PRJEB12345"


@pytest.mark.asyncio
async def test_ena_search_filters_by_term(respx_mock: respx.MockRouter) -> None:
    payload = [
        {
            "study_accession": "PRJEB200",
            "study_title": "Alzheimer brain RNA-seq",
            "study_description": "AD case/control.",
            "scientific_name": "Homo sapiens",
            "first_public": "2023-01-01",
        }
    ]
    respx_mock.get(f"{ENA_PORTAL_BASE}/search").mock(
        return_value=httpx.Response(200, json=payload)
    )

    async with ENAClient() as client:
        records = await client.search("alzheimer", max_results=10)

    assert len(records) == 1
    assert records[0].title.startswith("Alzheimer")


@pytest.mark.asyncio
async def test_ena_dispatches_term_by_prefix(respx_mock: respx.MockRouter) -> None:
    respx_mock.get(f"{ENA_PORTAL_BASE}/filereport").mock(
        side_effect=[
            httpx.Response(
                200,
                json=[
                    {
                        "study_accession": "PRJEB1",
                        "study_title": "x",
                        "scientific_name": "Homo sapiens",
                    }
                ],
            ),
            httpx.Response(200, json=[]),
        ]
    )
    async with ENAClient() as client:
        rows = await client.fetch_term("PRJEB1")
    assert len(rows) == 1


@pytest.mark.asyncio
async def test_ena_handles_429(respx_mock: respx.MockRouter) -> None:
    respx_mock.get(f"{ENA_PORTAL_BASE}/search").mock(
        side_effect=[httpx.Response(429), httpx.Response(429), httpx.Response(429)]
    )
    async with ENAClient() as client:
        with pytest.raises(ExternalServiceError):
            await client.search("anything")
