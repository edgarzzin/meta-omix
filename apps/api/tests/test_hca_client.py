from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.errors import ExternalServiceError
from app.services.ingestion.hca import AZUL_BASE, HCADataPortalClient

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_hca_fetch_project_parses_metadata(respx_mock: respx.MockRouter) -> None:
    payload = {
        "entryId": "12345678-1234-1234-1234-123456789012",
        "projects": [
            {
                "projectId": "12345678-1234-1234-1234-123456789012",
                "projectTitle": "Adult mouse heart atlas",
                "projectShortname": "MouseHeart",
                "projectDescription": "Single-cell of mouse cardiac tissue.",
                "publications": [
                    {"doi": "10.1016/j.cell.2024.01.001"},
                ],
            }
        ],
        "donorOrganisms": [
            {"genusSpecies": ["Mus musculus"], "disease": ["normal"]}
        ],
        "samples": [
            {"organ": ["heart"], "disease": ["normal"], "totalCells": 5000},
            {"organ": ["heart"], "disease": ["normal"], "totalCells": 3000},
        ],
        "cellSuspensions": [{"totalCells": 8000}],
        "protocols": [{"libraryConstructionApproach": ["10X 3' v3 sequencing"]}],
    }
    respx_mock.get(
        f"{AZUL_BASE}/index/projects/12345678-1234-1234-1234-123456789012"
    ).mock(return_value=httpx.Response(200, json=payload))

    async with HCADataPortalClient() as client:
        rec = await client.fetch_project("12345678-1234-1234-1234-123456789012")

    assert rec is not None
    assert rec.organism == "Mus musculus"
    assert rec.cell_count == 8000
    assert "heart" in rec.organ
    assert rec.library_construction == ["10X 3' v3 sequencing"]
    assert rec.publication_dois == ["10.1016/j.cell.2024.01.001"]


@pytest.mark.asyncio
async def test_hca_search_filters_by_term(respx_mock: respx.MockRouter) -> None:
    payload = {
        "hits": [
            {
                "entryId": "uuid-1",
                "projects": [{"projectId": "uuid-1", "projectTitle": "Heart atlas"}],
                "donorOrganisms": [{"genusSpecies": ["Mus musculus"]}],
                "samples": [{"organ": ["heart"], "disease": [], "totalCells": 100}],
                "cellSuspensions": [{"totalCells": 100}],
                "protocols": [],
            },
            {
                "entryId": "uuid-2",
                "projects": [{"projectId": "uuid-2", "projectTitle": "Brain atlas"}],
                "donorOrganisms": [{"genusSpecies": ["Homo sapiens"]}],
                "samples": [{"organ": ["brain"], "disease": [], "totalCells": 50}],
                "cellSuspensions": [{"totalCells": 50}],
                "protocols": [],
            },
        ]
    }
    respx_mock.get(f"{AZUL_BASE}/index/projects").mock(
        return_value=httpx.Response(200, json=payload)
    )

    async with HCADataPortalClient() as client:
        rows = await client.search("heart", max_results=5)

    assert len(rows) == 1
    assert rows[0].title == "Heart atlas"


@pytest.mark.asyncio
async def test_hca_handles_429(respx_mock: respx.MockRouter) -> None:
    respx_mock.get(f"{AZUL_BASE}/index/projects").mock(
        side_effect=[httpx.Response(429), httpx.Response(429), httpx.Response(429)]
    )
    async with HCADataPortalClient() as client:
        with pytest.raises(ExternalServiceError):
            await client.search("anything")
