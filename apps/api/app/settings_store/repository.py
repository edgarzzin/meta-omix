from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import select
from sqlalchemy.exc import NoResultFound

from app.errors import NotFoundError
from app.models.user_secret import UserSecret

if TYPE_CHECKING:
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession


class SecretRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_all(self, *, only_active: bool = True) -> list[UserSecret]:
        stmt = select(UserSecret).order_by(UserSecret.domain, UserSecret.label)
        if only_active:
            stmt = stmt.where(UserSecret.is_active.is_(True))
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def list_by_domain(self, domain: str, *, only_active: bool = True) -> list[UserSecret]:
        stmt = select(UserSecret).where(UserSecret.domain == domain)
        if only_active:
            stmt = stmt.where(UserSecret.is_active.is_(True))
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_active_for_domain(self, domain: str) -> UserSecret | None:
        stmt = (
            select(UserSecret)
            .where(UserSecret.domain == domain)
            .where(UserSecret.is_active.is_(True))
            .order_by(UserSecret.created_at.desc())
            .limit(1)
        )
        result = await self.session.execute(stmt)
        return result.scalars().first()

    async def get(self, secret_id: UUID) -> UserSecret:
        stmt = select(UserSecret).where(UserSecret.id == secret_id)
        result = await self.session.execute(stmt)
        try:
            return result.scalars().one()
        except NoResultFound as exc:
            raise NotFoundError(f"Secret {secret_id} not found") from exc

    async def add(self, secret: UserSecret) -> UserSecret:
        self.session.add(secret)
        await self.session.flush()
        return secret

    async def delete(self, secret_id: UUID) -> None:
        secret = await self.get(secret_id)
        await self.session.delete(secret)
        await self.session.flush()

    async def touch_last_used(self, secret_id: UUID) -> None:
        secret = await self.get(secret_id)
        secret.last_used_at = datetime.now(UTC)
        await self.session.flush()
