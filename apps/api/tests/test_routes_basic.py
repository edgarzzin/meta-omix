from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_openapi_schema_served(aclient) -> None:
    response = await aclient.get("/openapi.json")
    assert response.status_code == 200
    data = response.json()
    assert data["info"]["title"] == "METAOMIX API"
    assert "/api/v1/health" in data["paths"]


@pytest.mark.asyncio
async def test_docs_route_serves_html(aclient) -> None:
    response = await aclient.get("/docs")
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_recommended_models_route(aclient) -> None:
    response = await aclient.get("/api/v1/ollama/registry/recommended")
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body, list)
    assert len(body) >= 5
    names = {item["name"] for item in body}
    assert "qwen2.5:7b" in names


@pytest.mark.asyncio
async def test_unknown_route_returns_404(aclient) -> None:
    response = await aclient.get("/api/v1/this-does-not-exist")
    assert response.status_code == 404
