from __future__ import annotations

from typing import TYPE_CHECKING

import httpx
import pytest

from app.errors import ExternalServiceError
from app.services.ingestion.open_targets import (
    OPEN_TARGETS_GRAPHQL,
    OpenTargetsClient,
)

if TYPE_CHECKING:
    import respx


@pytest.mark.asyncio
async def test_open_targets_fetch_disease_parses_associations(
    respx_mock: respx.MockRouter,
) -> None:
    payload = {
        "data": {
            "disease": {
                "id": "EFO_0000249",
                "name": "Alzheimer disease",
                "description": "Neurodegenerative disorder",
                "therapeuticAreas": [
                    {"id": "EFO_0000651", "name": "nervous system disease"}
                ],
                "associatedTargets": {
                    "count": 2,
                    "rows": [
                        {
                            "score": 0.81,
                            "target": {
                                "id": "ENSG00000142192",
                                "approvedSymbol": "APP",
                                "approvedName": "amyloid beta precursor protein",
                                "biotype": "protein_coding",
                            },
                            "datatypeScores": [
                                {"id": "genetic_association", "score": 0.65},
                                {"id": "rna_expression", "score": 0.30},
                            ],
                            "datasourceScores": [],
                        },
                        {
                            "score": 0.55,
                            "target": {
                                "id": "ENSG00000130203",
                                "approvedSymbol": "APOE",
                                "approvedName": "apolipoprotein E",
                                "biotype": "protein_coding",
                            },
                            "datatypeScores": [
                                {"id": "genetic_association", "score": 0.7}
                            ],
                            "datasourceScores": [],
                        },
                    ],
                },
            }
        }
    }
    respx_mock.post(OPEN_TARGETS_GRAPHQL).mock(
        return_value=httpx.Response(200, json=payload)
    )

    async with OpenTargetsClient() as client:
        result = await client.fetch_disease("EFO_0000249", size=2)

    assert result is not None
    assert result.efo_id == "EFO_0000249"
    assert len(result.associations) == 2
    apo = next(a for a in result.associations if a.target_symbol == "APOE")
    assert apo.genetic_score == pytest.approx(0.7)


@pytest.mark.asyncio
async def test_open_targets_search_disease(respx_mock: respx.MockRouter) -> None:
    payload = {
        "data": {
            "search": {
                "hits": [
                    {
                        "id": "EFO_0000249",
                        "name": "Alzheimer disease",
                        "entity": "disease",
                        "description": "AD",
                        "object": {
                            "id": "EFO_0000249",
                            "name": "Alzheimer disease",
                            "description": "AD",
                            "therapeuticAreas": [{"id": "EFO_0000651", "name": "ns"}],
                        },
                    }
                ]
            }
        }
    }
    respx_mock.post(OPEN_TARGETS_GRAPHQL).mock(
        return_value=httpx.Response(200, json=payload)
    )
    async with OpenTargetsClient() as client:
        rows = await client.search_disease("alzheimer")
    assert len(rows) == 1
    assert rows[0].name == "Alzheimer disease"


@pytest.mark.asyncio
async def test_open_targets_propagates_graphql_errors(
    respx_mock: respx.MockRouter,
) -> None:
    respx_mock.post(OPEN_TARGETS_GRAPHQL).mock(
        return_value=httpx.Response(
            200,
            json={"errors": [{"message": "boom"}]},
        )
    )
    async with OpenTargetsClient() as client:
        with pytest.raises(ExternalServiceError):
            await client.fetch_disease("EFO_X")
