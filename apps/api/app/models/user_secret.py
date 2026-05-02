from __future__ import annotations

from datetime import datetime
from uuid import UUID

from sqlalchemy import Boolean, DateTime, Index, LargeBinary, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base
from app.db.types import created_at, jsonb_field, updated_at, uuid_pk


class UserSecret(Base):
    __tablename__ = "user_secrets"
    __table_args__ = (
        UniqueConstraint("domain", "label", name="uq_user_secrets_domain_label"),
        Index("ix_user_secrets_domain", "domain"),
    )

    id: Mapped[UUID] = uuid_pk()
    domain: Mapped[str] = mapped_column(String(64), nullable=False)
    label: Mapped[str] = mapped_column(String(128), nullable=False)
    masked_hint: Mapped[str | None] = mapped_column(String(64), nullable=True)
    ciphertext: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    nonce: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    aad: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    extra: Mapped[dict] = jsonb_field()
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    created_at: Mapped[datetime] = created_at()
    updated_at: Mapped[datetime] = updated_at()
    rotated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
