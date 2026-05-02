from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from pgvector.sqlalchemy import Vector
from sqlalchemy import (
    Boolean,
    Column,
    Computed,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import ARRAY, TSVECTOR
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.db.types import created_at, jsonb_field, updated_at, uuid_pk

if TYPE_CHECKING:
    from app.models.paper import Paper
    from app.models.sample import Sample
    from app.models.score import ScoreBreakdown


dataset_paper_link = Table(
    "dataset_paper_link",
    Base.metadata,
    Column("dataset_id", ForeignKey("datasets.id", ondelete="CASCADE"), primary_key=True),
    Column("paper_id", ForeignKey("papers.id", ondelete="CASCADE"), primary_key=True),
    Column("relation", String(32), nullable=False, default="mentions"),
)


class Dataset(Base):
    __tablename__ = "datasets"
    __table_args__ = (
        UniqueConstraint("source", "external_id", name="uq_datasets_source_external_id"),
        Index(
            "ix_datasets_disease_trgm",
            "disease",
            postgresql_using="gin",
            postgresql_ops={"disease": "gin_trgm_ops"},
        ),
        Index(
            "ix_datasets_title_trgm",
            "title",
            postgresql_using="gin",
            postgresql_ops={"title": "gin_trgm_ops"},
        ),
        Index("ix_datasets_organism", "organism"),
        Index("ix_datasets_data_type", "data_type"),
        Index("ix_datasets_year", "year"),
        Index("ix_datasets_opportunity_score", "opportunity_score"),
        Index("ix_datasets_search_vector", "search_vector", postgresql_using="gin"),
        Index(
            "ix_datasets_embedding_hnsw",
            "embedding",
            postgresql_using="hnsw",
            postgresql_ops={"embedding": "vector_cosine_ops"},
            postgresql_with={"m": 16, "ef_construction": 64},
        ),
    )

    id: Mapped[UUID] = uuid_pk()
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    external_id: Mapped[str] = mapped_column(String(64), nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)

    organism: Mapped[str | None] = mapped_column(String(128), nullable=True)
    disease: Mapped[str | None] = mapped_column(String(256), nullable=True)
    disease_category: Mapped[str | None] = mapped_column(String(64), nullable=True)
    tissue: Mapped[str | None] = mapped_column(String(128), nullable=True)
    data_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    platform: Mapped[str | None] = mapped_column(String(256), nullable=True)
    year: Mapped[int | None] = mapped_column(Integer, nullable=True)

    sample_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    raw_data_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    processed_data_available: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    citations_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    papers_derived_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    sample_score: Mapped[float | None] = mapped_column(nullable=True)
    metadata_quality_score: Mapped[float | None] = mapped_column(nullable=True)
    underexploration_score: Mapped[float | None] = mapped_column(nullable=True)
    disease_relevance_score: Mapped[float | None] = mapped_column(nullable=True)
    data_type_score: Mapped[float | None] = mapped_column(nullable=True)
    recency_score: Mapped[float | None] = mapped_column(nullable=True)
    opportunity_score: Mapped[float | None] = mapped_column(nullable=True)
    difficulty_score: Mapped[float | None] = mapped_column(nullable=True)

    score_explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    why_interesting: Mapped[str | None] = mapped_column(Text, nullable=True)
    why_underexplored: Mapped[str | None] = mapped_column(Text, nullable=True)
    suggested_analyses: Mapped[list[str]] = mapped_column(
        ARRAY(String), nullable=False, default=list, server_default="{}"
    )
    limitations: Mapped[str | None] = mapped_column(Text, nullable=True)

    metadata_raw: Mapped[dict] = jsonb_field()
    metadata_normalized: Mapped[dict] = jsonb_field()
    ontology_terms: Mapped[dict] = jsonb_field()

    embedding: Mapped[list[float] | None] = mapped_column(Vector(768), nullable=True)
    embedding_model: Mapped[str | None] = mapped_column(String(128), nullable=True)
    embedding_provider: Mapped[str | None] = mapped_column(String(64), nullable=True)
    embedded_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    embedding_text_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)

    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_files_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    search_vector: Mapped[str | None] = mapped_column(
        TSVECTOR,
        Computed(
            "setweight(to_tsvector('metaomix_english', coalesce(title, '')), 'A') || "
            "setweight(to_tsvector('metaomix_english', coalesce(summary, '')), 'B') || "
            "setweight(to_tsvector('metaomix_english', coalesce(disease, '')), 'C')",
            persisted=True,
        ),
    )

    indexed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = created_at()
    updated_at: Mapped[datetime] = updated_at()

    samples: Mapped[list[Sample]] = relationship(
        back_populates="dataset",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    papers: Mapped[list[Paper]] = relationship(
        secondary=dataset_paper_link,
        back_populates="datasets",
        lazy="selectin",
    )
    score_breakdowns: Mapped[list[ScoreBreakdown]] = relationship(
        back_populates="dataset",
        cascade="all, delete-orphan",
        order_by="ScoreBreakdown.computed_at.desc()",
        lazy="selectin",
    )
    tags: Mapped[list[DatasetTag]] = relationship(
        back_populates="dataset",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    @property
    def stable_id(self) -> str:
        return f"{self.source}:{self.external_id}"


class DatasetTag(Base):
    __tablename__ = "dataset_tags"
    __table_args__ = (
        UniqueConstraint("dataset_id", "tag", name="uq_dataset_tags_dataset_id_tag"),
        Index("ix_dataset_tags_tag", "tag"),
    )

    id: Mapped[UUID] = uuid_pk()
    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False
    )
    tag: Mapped[str] = mapped_column(String(128), nullable=False)
    namespace: Mapped[str | None] = mapped_column(String(64), nullable=True)

    dataset: Mapped[Dataset] = relationship(back_populates="tags")
