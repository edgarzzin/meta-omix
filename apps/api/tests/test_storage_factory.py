from __future__ import annotations

import pytest

from app.errors import AppError
from app.storage import get_storage, reset_storage
from app.storage.local_fs_backend import LocalFSStorage


@pytest.mark.asyncio
async def test_get_storage_returns_singleton(monkeypatch: pytest.MonkeyPatch) -> None:
    from app import storage as storage_mod
    from app.storage.local_fs_backend import LocalFSStorage as _LFS

    await reset_storage()
    monkeypatch.setattr(storage_mod, "_build_backend", lambda: _LFS(root="/tmp/x"))
    s1 = await get_storage()
    s2 = await get_storage()
    assert s1 is s2
    await reset_storage()


@pytest.mark.asyncio
async def test_byok_required_for_cloud_backends(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    from app import storage as storage_mod
    from app.config import settings as live_settings

    monkeypatch.setattr(live_settings, "storage_backend", "s3", raising=False)
    monkeypatch.setattr(
        storage_mod,
        "_build_backend",
        storage_mod._build_backend,
    )
    await reset_storage()
    with pytest.raises(AppError):
        await get_storage()
    await reset_storage()


@pytest.mark.asyncio
async def test_local_fs_backend_works(monkeypatch: pytest.MonkeyPatch, tmp_path) -> None:
    from app import storage as storage_mod
    from app.storage.local_fs_backend import LocalFSStorage as _LFS

    await reset_storage()
    monkeypatch.setattr(
        storage_mod,
        "_build_backend",
        lambda: _LFS(root=str(tmp_path / "testing")),
    )
    backend = await get_storage()
    assert backend.name == "local_fs"
    assert isinstance(backend, LocalFSStorage)
    await reset_storage()
