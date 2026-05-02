from __future__ import annotations

import secrets

import pytest

from app.errors import CryptoError
from app.settings_store.crypto import decrypt, encrypt, mask_secret


def test_roundtrip() -> None:
    key = secrets.token_bytes(32)
    plaintext = b"sk-anthropic-very-secret"
    aad = b"metaomix:ai.anthropic:My key"
    env = encrypt(key=key, plaintext=plaintext, aad=aad)
    out = decrypt(key=key, envelope=env)
    assert out == plaintext


def test_decrypt_with_wrong_key_fails() -> None:
    k1 = secrets.token_bytes(32)
    k2 = secrets.token_bytes(32)
    env = encrypt(key=k1, plaintext=b"secret", aad=b"aad")
    with pytest.raises(CryptoError):
        decrypt(key=k2, envelope=env)


def test_mask_secret_short_value() -> None:
    assert mask_secret("abcd") == "****"


def test_mask_secret_long_value() -> None:
    masked = mask_secret("sk-ant-api03-XXXXXXXXX-YYYY")
    assert masked.startswith("sk-a")
    assert masked.endswith("YYYY")
    assert "..." in masked


def test_invalid_key_size() -> None:
    with pytest.raises(CryptoError):
        encrypt(key=b"short", plaintext=b"x", aad=b"y")
