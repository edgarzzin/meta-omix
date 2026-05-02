from __future__ import annotations

import secrets
from typing import TYPE_CHECKING

import pytest

from app.errors import CryptoError
from app.settings_store.crypto import CipherEnvelope, decrypt, encrypt

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture(autouse=True)
def isolate_config(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("XDG_CONFIG_HOME", str(tmp_path))
    monkeypatch.delenv("MASTER_PASSWORD", raising=False)
    from app.config import get_settings

    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_password_too_short_rejected() -> None:
    from app.settings_store.master_key import MasterKeyManager

    mgr = MasterKeyManager()
    with pytest.raises(CryptoError):
        await mgr.set_master_password("short")


@pytest.mark.asyncio
async def test_set_master_password_creates_salt_file(tmp_path: Path) -> None:
    from app.settings_store.master_key import MasterKeyManager, _salt_path

    mgr = MasterKeyManager()
    await mgr.set_master_password("a-strong-password-12-chars+")
    assert mgr.is_ready()
    assert _salt_path().exists()


@pytest.mark.asyncio
async def test_cannot_set_when_already_configured() -> None:
    from app.settings_store.master_key import MasterKeyManager

    mgr = MasterKeyManager()
    await mgr.set_master_password("first-password-12+chars")
    with pytest.raises(CryptoError):
        await mgr.set_master_password("second-password-12+chars")


@pytest.mark.asyncio
async def test_rotate_rewraps_secrets() -> None:
    from app.settings_store.master_key import MasterKeyManager

    mgr = MasterKeyManager()
    await mgr.set_master_password("alpha-original-key-22-bytes")

    old_key = mgr.get_key()
    aad = b"metaomix:test:k"
    envelope = encrypt(key=old_key, plaintext=b"my-api-key", aad=aad)
    blobs = [{"ciphertext": envelope.ciphertext, "nonce": envelope.nonce, "aad": aad}]

    async def rewrap(*, old_key: bytes, new_key: bytes) -> None:
        for blob in blobs:
            plain = decrypt(
                key=old_key,
                envelope=CipherEnvelope(
                    ciphertext=blob["ciphertext"],
                    nonce=blob["nonce"],
                    aad=blob["aad"],
                ),
            )
            new_env = encrypt(key=new_key, plaintext=plain, aad=blob["aad"])
            blob["ciphertext"] = new_env.ciphertext
            blob["nonce"] = new_env.nonce

    await mgr.rotate_master_password(
        old_password="alpha-original-key-22-bytes",
        new_password="beta-new-stronger-key-25-bytes",
        rewrap_secrets=rewrap,
    )

    new_key = mgr.get_key()
    decrypted = decrypt(
        key=new_key,
        envelope=CipherEnvelope(
            ciphertext=blobs[0]["ciphertext"],
            nonce=blobs[0]["nonce"],
            aad=aad,
        ),
    )
    assert decrypted == b"my-api-key"

    with pytest.raises(CryptoError):
        decrypt(
            key=old_key,
            envelope=CipherEnvelope(
                ciphertext=blobs[0]["ciphertext"],
                nonce=blobs[0]["nonce"],
                aad=aad,
            ),
        )


@pytest.mark.asyncio
async def test_rotate_requires_old_password() -> None:
    from app.settings_store.master_key import MasterKeyManager

    mgr = MasterKeyManager()
    await mgr.set_master_password("some-strong-password-here")

    async def noop(*, old_key: bytes, new_key: bytes) -> None:
        return

    with pytest.raises(CryptoError):
        await mgr.rotate_master_password(
            old_password=None,
            new_password="next-strong-password-here-too",
            rewrap_secrets=noop,
        )


@pytest.mark.asyncio
async def test_adopt_key_sets_in_memory_state() -> None:
    from app.settings_store.master_key import MasterKeyManager

    mgr = MasterKeyManager()
    key = secrets.token_bytes(32)
    await mgr.adopt_key(key)
    assert mgr.is_ready()
    assert mgr.get_key() == key
    assert mgr.source == "master_password"
