from __future__ import annotations

import secrets
from types import SimpleNamespace
from typing import TYPE_CHECKING
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.settings_store.crypto import CipherEnvelope, decrypt, encrypt
from app.settings_store.service import SettingsStore

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture(autouse=True)
def isolate_config(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path))
    return


def _make_secret(domain: str, label: str, key: bytes, value: bytes):
    aad = f"metaomix:{domain}:{label}".encode()
    env = encrypt(key=key, plaintext=value, aad=aad)
    return SimpleNamespace(
        id=f"id-{label}",
        domain=domain,
        label=label,
        ciphertext=env.ciphertext,
        nonce=env.nonce,
        aad=env.aad,
        is_active=True,
        extra={},
        masked_hint="****",
    )


@pytest.mark.asyncio
async def test_rewrap_all_re_encrypts_each_secret() -> None:
    old_key = secrets.token_bytes(32)
    new_key = secrets.token_bytes(32)
    secret = _make_secret("ai.anthropic", "k1", old_key, b"my-token")

    session = MagicMock()
    session.flush = AsyncMock()
    repo = MagicMock()
    repo.list_all = AsyncMock(return_value=[secret])

    store = SettingsStore(session)
    store.repo = repo

    rewrapped = await store.rewrap_all(old_key=old_key, new_key=new_key)
    assert rewrapped == 1
    assert (
        secret.ciphertext != encrypt(key=old_key, plaintext=b"my-token", aad=secret.aad).ciphertext
    )

    plain = decrypt(
        key=new_key,
        envelope=CipherEnvelope(
            ciphertext=secret.ciphertext,
            nonce=secret.nonce,
            aad=secret.aad,
        ),
    )
    assert plain == b"my-token"
