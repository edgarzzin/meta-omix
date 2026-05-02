from __future__ import annotations

import secrets
from dataclasses import dataclass
from typing import Final

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.errors import CryptoError

NONCE_BYTES: Final[int] = 12


@dataclass(frozen=True, slots=True)
class CipherEnvelope:
    ciphertext: bytes
    nonce: bytes
    aad: bytes


def encrypt(*, key: bytes, plaintext: bytes, aad: bytes) -> CipherEnvelope:
    if len(key) != 32:
        raise CryptoError("Master key must be 32 bytes (AES-256-GCM).")
    cipher = AESGCM(key)
    nonce = secrets.token_bytes(NONCE_BYTES)
    ct = cipher.encrypt(nonce, plaintext, aad)
    return CipherEnvelope(ciphertext=ct, nonce=nonce, aad=aad)


def decrypt(*, key: bytes, envelope: CipherEnvelope) -> bytes:
    cipher = AESGCM(key)
    try:
        return cipher.decrypt(envelope.nonce, envelope.ciphertext, envelope.aad)
    except InvalidTag as exc:
        raise CryptoError(
            "Decryption failed. The master key may have changed or the secret is corrupted.",
            code="decryption_failed",
        ) from exc


def mask_secret(value: str, *, prefix_chars: int = 4, suffix_chars: int = 4) -> str:
    s = value.strip()
    if len(s) <= prefix_chars + suffix_chars:
        return "*" * len(s)
    return f"{s[:prefix_chars]}...{'*' * 4}{s[-suffix_chars:]}"
