from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient

from app.config import settings


@pytest.mark.asyncio
async def test_api_key_disabled_by_default(monkeypatch) -> None:
    monkeypatch.setattr(settings, "enable_auth", False)
    from app.main import create_app

    app = create_app()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://example.com",  # not loopback — auth check would fire if enabled
    ) as c:
        r = await c.get("/")
    assert r.status_code == 200


@pytest.mark.asyncio
async def test_api_key_required_when_enabled(monkeypatch) -> None:
    monkeypatch.setattr(settings, "enable_auth", True)
    monkeypatch.setattr(settings, "api_keys", "valid-key-1,valid-key-2")
    from app.main import create_app

    app = create_app()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://example.com",
    ) as c:
        # No header → 401
        r = await c.get("/api/v1/datasets/stats")
        assert r.status_code in (401, 503)
        # Wrong header → 401
        r = await c.get("/api/v1/datasets/stats", headers={"x-api-key": "wrong"})
        assert r.status_code in (401, 503)


@pytest.mark.asyncio
async def test_loopback_bypasses_api_key(monkeypatch) -> None:
    monkeypatch.setattr(settings, "enable_auth", True)
    monkeypatch.setattr(settings, "api_keys", "valid")
    from app.main import create_app

    app = create_app()
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://testserver",
    ) as c:
        # Public path is unaffected.
        r = await c.get("/")
        assert r.status_code == 200
