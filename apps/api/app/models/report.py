from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.db.types import created_at, jsonb_field, uuid_pk

if TYPE_CHECKING:
    from app.models.dataset import Dataset


class Report(Base):
    __tablename__ = "reports"
    __table_args__ = (
        Index("ix_reports_dataset_id", "dataset_id"),
        Index("ix_reports_created_at", "created_at"),
    )

    id: Mapped[UUID] = uuid_pk()
    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(512), nullable=False)
    body_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)

    provider: Mapped[str] = mapped_column(String(64), nullable=False)
    model: Mapped[str] = mapped_column(String(128), nullable=False)
    seed: Mapped[int | None] = mapped_column(nullable=True)
    prompt_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    response_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)

    parameters: Mapped[dict] = jsonb_field()
    sections: Mapped[dict] = jsonb_field()

    created_at: Mapped[datetime] = created_at()

    dataset: Mapped[Dataset] = relationship(lazy="joined")
