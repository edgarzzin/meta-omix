from __future__ import annotations

from typing import TYPE_CHECKING

from app.errors import NotFoundError
from app.models.user_secret import UserSecret
from app.settings_store.audit import record_secret_event
from app.settings_store.crypto import (
    CipherEnvelope,
    decrypt,
    encrypt,
    mask_secret,
)
from app.settings_store.master_key import MasterKeyManager
from app.settings_store.repository import SecretRepository

if TYPE_CHECKING:
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession


def _make_aad(domain: str, label: str) -> bytes:
    return f"metaomix:{domain}:{label}".encode()


class SettingsStore:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = SecretRepository(session)
        self._key_mgr = MasterKeyManager.get_instance()

    async def list_secrets(self, *, only_active: bool = True) -> list[UserSecret]:
        return await self.repo.list_all(only_active=only_active)

    async def add_secret(
        self,
        *,
        domain: str,
        label: str,
        value: str,
        extra: dict | None = None,
    ) -> UserSecret:
        await self._key_mgr.ensure_ready()
        envelope = encrypt(
            key=self._key_mgr.get_key(),
            plaintext=value.encode("utf-8"),
            aad=_make_aad(domain, label),
        )
        record = UserSecret(
            domain=domain,
            label=label,
            masked_hint=mask_secret(value),
            ciphertext=envelope.ciphertext,
            nonce=envelope.nonce,
            aad=envelope.aad,
            extra=extra or {},
            is_active=True,
        )
        await self.repo.add(record)
        await record_secret_event(
            self.session,
            action="created",
            domain=domain,
            secret_id=str(record.id),
        )
        return record

    async def update_secret(
        self,
        secret_id: UUID,
        *,
        label: str | None = None,
        value: str | None = None,
        extra: dict | None = None,
        is_active: bool | None = None,
    ) -> UserSecret:
        record = await self.repo.get(secret_id)
        if label is not None:
            record.label = label
        if extra is not None:
            record.extra = extra
        if is_active is not None:
            record.is_active = is_active
        if value is not None:
            await self._key_mgr.ensure_ready()
            envelope = encrypt(
                key=self._key_mgr.get_key(),
                plaintext=value.encode("utf-8"),
                aad=_make_aad(record.domain, record.label),
            )
            record.ciphertext = envelope.ciphertext
            record.nonce = envelope.nonce
            record.aad = envelope.aad
            record.masked_hint = mask_secret(value)
            from datetime import UTC, datetime

            record.rotated_at = datetime.now(UTC)
        await self.session.flush()
        await record_secret_event(
            self.session,
            action="rotated" if value is not None else "updated",
            domain=record.domain,
            secret_id=str(record.id),
        )
        return record

    async def delete_secret(self, secret_id: UUID) -> None:
        record = await self.repo.get(secret_id)
        domain = record.domain
        await self.repo.delete(secret_id)
        await record_secret_event(
            self.session,
            action="deleted",
            domain=domain,
            secret_id=str(secret_id),
        )

    async def reveal(self, *, domain: str, label: str | None = None) -> str | None:
        if label is None:
            record = await self.repo.get_active_for_domain(domain)
        else:
            secrets_list = await self.repo.list_by_domain(domain)
            record = next((s for s in secrets_list if s.label == label), None)
        if record is None:
            return None
        await self._key_mgr.ensure_ready()
        envelope = CipherEnvelope(
            ciphertext=record.ciphertext,
            nonce=record.nonce,
            aad=record.aad,
        )
        plain = decrypt(key=self._key_mgr.get_key(), envelope=envelope)
        await self.repo.touch_last_used(record.id)
        await record_secret_event(
            self.session,
            action="used",
            domain=record.domain,
            secret_id=str(record.id),
        )
        return plain.decode("utf-8")

    async def reveal_or_raise(self, *, domain: str, label: str | None = None) -> str:
        v = await self.reveal(domain=domain, label=label)
        if v is None:
            raise NotFoundError(f"No active secret configured for domain '{domain}'.")
        return v

    async def rewrap_all(self, *, old_key: bytes, new_key: bytes) -> int:
        """Re-encrypt every active secret with `new_key`.

        Used during master-password rotation. Streams through the database
        in batches, decrypts with the old key (provided, not the in-memory
        master), and rewrites with the new key.
        """
        from app.settings_store.crypto import (
            CipherEnvelope as Env,
        )
        from app.settings_store.crypto import (
            decrypt as decrypt_fn,
        )
        from app.settings_store.crypto import (
            encrypt as encrypt_fn,
        )

        records = await self.repo.list_all(only_active=False)
        rewrapped = 0
        for record in records:
            envelope = Env(
                ciphertext=record.ciphertext,
                nonce=record.nonce,
                aad=record.aad,
            )
            plain = decrypt_fn(key=old_key, envelope=envelope)
            new_envelope = encrypt_fn(
                key=new_key,
                plaintext=plain,
                aad=record.aad,
            )
            record.ciphertext = new_envelope.ciphertext
            record.nonce = new_envelope.nonce
            rewrapped += 1
        await self.session.flush()
        return rewrapped
