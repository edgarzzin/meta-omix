from __future__ import annotations

import pytest


@pytest.mark.asyncio
async def test_health_endpoint(aclient) -> None:
    response = await aclient.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "metaomix-api"


@pytest.mark.asyncio
async def test_root_endpoint(aclient) -> None:
    response = await aclient.get("/")
    assert response.status_code == 200
    body = response.json()
    assert body["docs"] == "/docs"
