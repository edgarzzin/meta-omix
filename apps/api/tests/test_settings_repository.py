from __future__ import annotations

from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.settings_store.repository import SecretRepository


def _record(**kwargs):
    base = {
        "id": "id-1",
        "domain": "ai.openai",
        "label": "default",
        "is_active": True,
        "last_used_at": None,
    }
    base.update(kwargs)
    return SimpleNamespace(**base)


def _session_with_scalars(items: list) -> MagicMock:
    scalars_mock = MagicMock()
    scalars_mock.all = MagicMock(return_value=items)
    scalars_mock.first = MagicMock(return_value=items[0] if items else None)
    scalars_mock.one = MagicMock(return_value=items[0] if items else None)
    result = MagicMock()
    result.scalars = MagicMock(return_value=scalars_mock)
    session = MagicMock()
    session.execute = AsyncMock(return_value=result)
    session.add = MagicMock()
    session.flush = AsyncMock()
    session.delete = AsyncMock()
    return session


@pytest.mark.asyncio
async def test_list_all_returns_active_only_by_default() -> None:
    record = _record()
    session = _session_with_scalars([record])
    repo = SecretRepository(session)
    items = await repo.list_all()
    assert items == [record]


@pytest.mark.asyncio
async def test_get_active_for_domain_returns_first() -> None:
    record = _record()
    session = _session_with_scalars([record])
    repo = SecretRepository(session)
    out = await repo.get_active_for_domain("ai.openai")
    assert out is record


@pytest.mark.asyncio
async def test_add_record_flushes_session() -> None:
    session = _session_with_scalars([])
    repo = SecretRepository(session)
    rec = _record()
    out = await repo.add(rec)
    session.add.assert_called_with(rec)
    session.flush.assert_awaited()
    assert out is rec


@pytest.mark.asyncio
async def test_touch_last_used_updates_timestamp() -> None:
    record = _record()
    session = _session_with_scalars([record])
    repo = SecretRepository(session)
    await repo.touch_last_used("id-1")
    assert isinstance(record.last_used_at, datetime)
