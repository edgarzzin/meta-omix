from __future__ import annotations

import asyncio
import contextlib
import os
import secrets
from pathlib import Path
from typing import Final

import structlog
from argon2.low_level import Type as Argon2Type
from argon2.low_level import hash_secret_raw

from app.config import settings
from app.errors import CryptoError

logger = structlog.get_logger("metaomix.master_key")

KEY_BYTES: Final[int] = 32
SALT_BYTES: Final[int] = 16
ARGON2_TIME_COST: Final[int] = 3
ARGON2_MEMORY_COST: Final[int] = 256 * 1024
ARGON2_PARALLELISM: Final[int] = 4

_KEYRING_SERVICE = "metaomix"
_KEYRING_USER = "master-key"


def _config_dir() -> Path:
    base = os.environ.get("XDG_CONFIG_HOME") or str(Path.home() / ".config")
    p = Path(base) / "metaomix"
    p.mkdir(parents=True, exist_ok=True)
    return p


def _salt_path() -> Path:
    return _config_dir() / "salt"


def _verifier_path() -> Path:
    return _config_dir() / "verifier.bin"


VERIFIER_PLAINTEXT = b"metaomix-master-key-verifier-v1"
VERIFIER_AAD = b"metaomix:system.verifier:default"


def _write_verifier(key: bytes) -> None:
    """Encrypt a known plaintext under `key` so future verify calls can
    detect an incorrect password even when no BYOK secret has been stored."""
    from app.settings_store.crypto import encrypt

    envelope = encrypt(key=key, plaintext=VERIFIER_PLAINTEXT, aad=VERIFIER_AAD)
    blob = envelope.nonce + envelope.ciphertext
    path = _verifier_path()
    path.write_bytes(blob)
    try:
        path.chmod(0o600)
    except OSError:
        pass


def _read_verifier() -> tuple[bytes, bytes] | None:
    path = _verifier_path()
    if not path.exists():
        return None
    blob = path.read_bytes()
    if len(blob) < 13:
        return None
    nonce, ciphertext = blob[:12], blob[12:]
    return nonce, ciphertext


def verify_password(candidate_key: bytes) -> bool:
    """Return True iff the candidate master key decrypts the on-disk verifier.
    If no verifier is stored, returns True (legacy install — user is just
    bootstrapping). Callers that have access to a UserSecret should still
    prefer to verify against that instead."""
    from app.settings_store.crypto import CipherEnvelope, decrypt

    blob = _read_verifier()
    if blob is None:
        return True
    nonce, ciphertext = blob
    try:
        plain = decrypt(
            key=candidate_key,
            envelope=CipherEnvelope(
                ciphertext=ciphertext, nonce=nonce, aad=VERIFIER_AAD
            ),
        )
    except CryptoError:
        return False
    return plain == VERIFIER_PLAINTEXT


class MasterKeyManager:
    _instance: MasterKeyManager | None = None
    _lock = asyncio.Lock()

    def __init__(self) -> None:
        self._key: bytes | None = None
        self._source: str | None = None
        self._verifier: bytes | None = None

    @classmethod
    def get_instance(cls) -> MasterKeyManager:
        if cls._instance is None:
            cls._instance = MasterKeyManager()
        return cls._instance

    async def ensure_ready(self) -> None:
        async with self._lock:
            if self._key:
                return
            key, source = await asyncio.to_thread(self._derive_key)
            self._source = source
            # When the salt file exists but no master password is supplied
            # (env or interactive verify), `_derive_key` returns an empty
            # placeholder key with source="master_password_required". Keep
            # `_key` as None in that case so `is_ready()` correctly reports
            # the locked state to the frontend.
            self._key = key if key else None
            logger.info("master_key_ready", source=self._source, locked=self._key is None)

    def get_key(self) -> bytes:
        if not self._key:
            raise CryptoError(
                "Master key not initialized. Call ensure_ready() first.",
                code="master_key_not_ready",
            )
        return self._key

    @property
    def source(self) -> str:
        return self._source or "unknown"

    def is_ready(self) -> bool:
        return bool(self._key)

    def has_master_password_set(self) -> bool:
        """Whether a master-password salt file already exists on disk."""
        return _salt_path().exists()

    async def adopt_key(self, key: bytes) -> None:
        async with self._lock:
            self._key = key
            self._source = "master_password"

    def has_keyring(self) -> bool:
        try:
            import keyring
            from keyring.errors import NoKeyringError

            try:
                # Probing get_password is enough to detect availability.
                keyring.get_password(_KEYRING_SERVICE, _KEYRING_USER)
                return True
            except NoKeyringError:
                return False
        except Exception:
            return False

    async def set_master_password(self, password: str) -> None:
        """Set up a fresh master password.

        Refuses to overwrite an existing salt; rotation must go through
        :meth:`rotate_master_password` because the existing key is needed
        to re-encrypt secrets first.
        """
        if len(password) < 12:
            raise CryptoError(
                "Master password must be at least 12 characters.",
                code="master_password_too_weak",
            )
        if self.has_master_password_set():
            raise CryptoError(
                "Master password is already configured. Use rotate instead.",
                code="master_password_already_set",
            )
        async with self._lock:
            key = await asyncio.to_thread(self._derive_from_password, password)
            self._key = key
            self._source = "master_password"
            await asyncio.to_thread(_write_verifier, key)
        logger.info("master_password_initialized")

    async def rotate_master_password(
        self,
        *,
        old_password: str | None,
        new_password: str,
        rewrap_secrets,
    ) -> None:
        """Rotate the master password.

        `rewrap_secrets` is a callable that takes (old_key, new_key) and
        re-encrypts every secret in the database. The actual rewrap lives
        in `app.settings_store.service` to keep this module DB-agnostic.
        """
        if len(new_password) < 12:
            raise CryptoError(
                "Master password must be at least 12 characters.",
                code="master_password_too_weak",
            )
        if not self.has_master_password_set():
            raise CryptoError(
                "No master password configured. Use set_master_password.",
                code="master_password_not_set",
            )
        if old_password is None:
            raise CryptoError(
                "Old master password required for rotation.",
                code="master_password_required",
            )
        salt = _salt_path().read_bytes()
        old_key = await asyncio.to_thread(self._derive_from_password, old_password, salt)

        new_salt = secrets.token_bytes(SALT_BYTES)
        new_key = await asyncio.to_thread(self._derive_from_password, new_password, new_salt)

        try:
            await rewrap_secrets(old_key=old_key, new_key=new_key)
        except Exception:
            logger.exception("master_password_rotation_rewrap_failed")
            raise

        salt_file = _salt_path()
        salt_file.write_bytes(new_salt)
        with contextlib.suppress(OSError):
            salt_file.chmod(0o600)
        await asyncio.to_thread(_write_verifier, new_key)
        async with self._lock:
            self._key = new_key
            self._source = "master_password"
        logger.info("master_password_rotated")

    def _derive_key(self) -> tuple[bytes, str]:
        if settings.master_password:
            return (
                self._derive_from_password(settings.master_password),
                "master_password",
            )
        if self.has_master_password_set():
            return (
                b"",
                "master_password_required",
            )
        try:
            return self._derive_from_keyring(), "os_keychain"
        except Exception as exc:
            logger.warning("keyring_unavailable", error=str(exc))

        return self._derive_ephemeral(), "ephemeral"

    @staticmethod
    def _derive_from_keyring() -> bytes:
        import keyring
        from keyring.errors import NoKeyringError

        try:
            stored = keyring.get_password(_KEYRING_SERVICE, _KEYRING_USER)
        except NoKeyringError as exc:
            raise CryptoError(str(exc)) from exc

        if stored:
            return bytes.fromhex(stored)

        new_key = secrets.token_bytes(KEY_BYTES)
        keyring.set_password(_KEYRING_SERVICE, _KEYRING_USER, new_key.hex())
        return new_key

    @staticmethod
    def _derive_from_password(password: str, salt: bytes | None = None) -> bytes:
        salt_file = _salt_path()
        if salt is not None:
            return hash_secret_raw(
                secret=password.encode("utf-8"),
                salt=salt,
                time_cost=ARGON2_TIME_COST,
                memory_cost=ARGON2_MEMORY_COST,
                parallelism=ARGON2_PARALLELISM,
                hash_len=KEY_BYTES,
                type=Argon2Type.ID,
            )
        if salt_file.exists():
            file_salt = salt_file.read_bytes()
        else:
            file_salt = secrets.token_bytes(SALT_BYTES)
            salt_file.write_bytes(file_salt)
            with contextlib.suppress(OSError):
                salt_file.chmod(0o600)

        return hash_secret_raw(
            secret=password.encode("utf-8"),
            salt=file_salt,
            time_cost=ARGON2_TIME_COST,
            memory_cost=ARGON2_MEMORY_COST,
            parallelism=ARGON2_PARALLELISM,
            hash_len=KEY_BYTES,
            type=Argon2Type.ID,
        )

    @staticmethod
    def _derive_ephemeral() -> bytes:
        logger.warning(
            "master_key_ephemeral",
            note="No keychain or master password available. "
            "BYOK secrets will not survive container restart unless you set MASTER_PASSWORD.",
        )
        return secrets.token_bytes(KEY_BYTES)
