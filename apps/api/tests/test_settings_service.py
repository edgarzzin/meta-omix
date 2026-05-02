from __future__ import annotations

import secrets
from types import SimpleNamespace
from typing import TYPE_CHECKING
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.settings_store.crypto import CipherEnvelope, decrypt
from app.settings_store.service import SettingsStore

if TYPE_CHECKING:
    from pathlib import Path


def _session() -> MagicMock:
    session = MagicMock()
    session.add = MagicMock()
    session.flush = AsyncMock()
    return session


@pytest.fixture(autouse=True)
def isolate_config(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path))
    return


@pytest.mark.asyncio
async def test_add_secret_encrypts_value() -> None:
    session = _session()
    store = SettingsStore(session)
    fake_key = secrets.token_bytes(32)

    repo_mock = MagicMock()
    repo_mock.add = AsyncMock(side_effect=lambda r: r)
    store.repo = repo_mock

    with (
        patch.object(store._key_mgr, "ensure_ready", AsyncMock()),
        patch.object(store._key_mgr, "get_key", lambda: fake_key),
    ):
        record = await store.add_secret(domain="ai.openai", label="primary", value="sk-test-1234")

    assert record.domain == "ai.openai"
    assert record.label == "primary"
    decrypted = decrypt(
        key=fake_key,
        envelope=CipherEnvelope(
            ciphertext=record.ciphertext,
            nonce=record.nonce,
            aad=record.aad,
        ),
    )
    assert decrypted == b"sk-test-1234"


@pytest.mark.asyncio
async def test_reveal_returns_none_when_no_record() -> None:
    session = _session()
    store = SettingsStore(session)
    repo_mock = MagicMock()
    repo_mock.get_active_for_domain = AsyncMock(return_value=None)
    store.repo = repo_mock
    out = await store.reveal(domain="ai.openai")
    assert out is None


@pytest.mark.asyncio
async def test_reveal_or_raise_raises_when_missing() -> None:
    from app.errors import NotFoundError

    session = _session()
    store = SettingsStore(session)
    repo_mock = MagicMock()
    repo_mock.get_active_for_domain = AsyncMock(return_value=None)
    store.repo = repo_mock
    with pytest.raises(NotFoundError):
        await store.reveal_or_raise(domain="ai.openai")


@pytest.mark.asyncio
async def test_update_secret_with_new_value() -> None:
    from app.settings_store.crypto import encrypt

    session = _session()
    store = SettingsStore(session)
    fake_key = secrets.token_bytes(32)

    aad = b"metaomix:ai.openai:foo"
    env = encrypt(key=fake_key, plaintext=b"old", aad=aad)
    record = SimpleNamespace(
        id="rec1",
        domain="ai.openai",
        label="foo",
        ciphertext=env.ciphertext,
        nonce=env.nonce,
        aad=env.aad,
        is_active=True,
        rotated_at=None,
        masked_hint=None,
    )
    repo_mock = MagicMock()
    repo_mock.get = AsyncMock(return_value=record)
    store.repo = repo_mock

    with (
        patch.object(store._key_mgr, "ensure_ready", AsyncMock()),
        patch.object(store._key_mgr, "get_key", lambda: fake_key),
    ):
        out = await store.update_secret("rec1", value="new-secret-key", is_active=True)

    decrypted = decrypt(
        key=fake_key,
        envelope=CipherEnvelope(
            ciphertext=out.ciphertext,
            nonce=out.nonce,
            aad=out.aad,
        ),
    )
    assert decrypted == b"new-secret-key"
    assert out.rotated_at is not None
