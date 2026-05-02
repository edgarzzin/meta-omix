from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.db.types import created_at, jsonb_field, uuid_pk

if TYPE_CHECKING:
    from app.models.dataset import Dataset


class Notebook(Base):
    __tablename__ = "notebooks"
    __table_args__ = (
        Index("ix_notebooks_dataset_id", "dataset_id"),
        Index("ix_notebooks_kind", "kind"),
        Index("ix_notebooks_created_at", "created_at"),
    )

    id: Mapped[UUID] = uuid_pk()
    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False)
    kind: Mapped[str] = mapped_column(String(32), nullable=False, default="generic")
    storage_key: Mapped[str] = mapped_column(String(512), nullable=False)
    storage_backend: Mapped[str] = mapped_column(String(32), nullable=False, default="minio")
    cell_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    preview_cell_source: Mapped[str | None] = mapped_column(Text, nullable=True)
    parameters: Mapped[dict] = jsonb_field()
    created_at: Mapped[datetime] = created_at()

    dataset: Mapped[Dataset] = relationship(lazy="joined")
