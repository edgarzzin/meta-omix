from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Index, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.db.types import created_at, jsonb_field, uuid_pk

if TYPE_CHECKING:
    from app.models.dataset import Dataset


class Sample(Base):
    __tablename__ = "samples"
    __table_args__ = (
        UniqueConstraint("dataset_id", "external_id", name="uq_samples_dataset_id_external_id"),
        Index("ix_samples_external_id", "external_id"),
    )

    id: Mapped[UUID] = uuid_pk()
    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False
    )
    external_id: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str | None] = mapped_column(Text, nullable=True)
    organism: Mapped[str | None] = mapped_column(String(128), nullable=True)
    tissue: Mapped[str | None] = mapped_column(String(128), nullable=True)
    cell_type: Mapped[str | None] = mapped_column(String(128), nullable=True)
    condition: Mapped[str | None] = mapped_column(String(128), nullable=True)
    treatment: Mapped[str | None] = mapped_column(String(256), nullable=True)
    age: Mapped[str | None] = mapped_column(String(64), nullable=True)
    sex: Mapped[str | None] = mapped_column(String(16), nullable=True)
    metadata_raw: Mapped[dict] = jsonb_field()
    created_at: Mapped[datetime] = created_at()

    dataset: Mapped[Dataset] = relationship(back_populates="samples")
