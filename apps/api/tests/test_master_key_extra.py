from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

from app.errors import CryptoError
from app.settings_store.master_key import MasterKeyManager

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture(autouse=True)
def isolate_config(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path))
    from app.config import get_settings

    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_get_key_raises_when_not_initialized() -> None:
    mgr = MasterKeyManager()
    with pytest.raises(CryptoError):
        mgr.get_key()


@pytest.mark.asyncio
async def test_singleton_get_instance_returns_same() -> None:
    a = MasterKeyManager.get_instance()
    b = MasterKeyManager.get_instance()
    assert a is b


@pytest.mark.asyncio
async def test_has_master_password_set_initially_false() -> None:
    mgr = MasterKeyManager()
    assert mgr.has_master_password_set() is False


@pytest.mark.asyncio
async def test_source_property_unknown_before_ready() -> None:
    mgr = MasterKeyManager()
    assert mgr.source == "unknown"


@pytest.mark.asyncio
async def test_rotate_rejects_short_new_password() -> None:
    mgr = MasterKeyManager()
    await mgr.set_master_password("a-strong-original-password")

    async def noop(*, old_key: bytes, new_key: bytes) -> None:
        return

    with pytest.raises(CryptoError):
        await mgr.rotate_master_password(
            old_password="a-strong-original-password",
            new_password="short",
            rewrap_secrets=noop,
        )


@pytest.mark.asyncio
async def test_rotate_rejects_when_not_configured() -> None:
    mgr = MasterKeyManager()

    async def noop(*, old_key: bytes, new_key: bytes) -> None:
        return

    with pytest.raises(CryptoError):
        await mgr.rotate_master_password(
            old_password="old-password-strong",
            new_password="new-password-strong",
            rewrap_secrets=noop,
        )


@pytest.mark.asyncio
async def test_ensure_ready_uses_ephemeral_when_no_keyring(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        "app.settings_store.master_key.MasterKeyManager._derive_from_keyring",
        staticmethod(lambda: (_ for _ in ()).throw(CryptoError("no keyring"))),
    )
    mgr = MasterKeyManager()
    await mgr.ensure_ready()
    assert mgr.is_ready()
    assert mgr.source in ("ephemeral", "master_password_required")
