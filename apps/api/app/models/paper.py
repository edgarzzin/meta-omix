from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import DateTime, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.db.types import created_at, updated_at, uuid_pk
from app.models.dataset import dataset_paper_link

if TYPE_CHECKING:
    from app.models.dataset import Dataset


class Paper(Base):
    __tablename__ = "papers"
    __table_args__ = (
        UniqueConstraint("pmid", name="uq_papers_pmid"),
        Index("ix_papers_year", "year"),
        Index("ix_papers_doi", "doi"),
    )

    id: Mapped[UUID] = uuid_pk()
    pmid: Mapped[str] = mapped_column(String(32), nullable=False)
    doi: Mapped[str | None] = mapped_column(String(128), nullable=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    abstract: Mapped[str | None] = mapped_column(Text, nullable=True)
    journal: Mapped[str | None] = mapped_column(String(256), nullable=True)
    year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    authors: Mapped[list[str]] = mapped_column(
        ARRAY(String), nullable=False, default=list, server_default="{}"
    )
    mesh_terms: Mapped[list[str]] = mapped_column(
        ARRAY(String), nullable=False, default=list, server_default="{}"
    )

    citations_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    relative_citation_ratio: Mapped[float | None] = mapped_column(nullable=True)

    embedding: Mapped[list[float] | None] = mapped_column(Vector(768), nullable=True)
    embedding_text_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)

    fetched_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = created_at()
    updated_at: Mapped[datetime] = updated_at()

    datasets: Mapped[list[Dataset]] = relationship(
        secondary=dataset_paper_link,
        back_populates="papers",
        lazy="selectin",
    )
