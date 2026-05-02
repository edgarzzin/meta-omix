from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Float, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base
from app.db.types import created_at, jsonb_field, uuid_pk

if TYPE_CHECKING:
    from app.models.dataset import Dataset


class ScoreBreakdown(Base):
    __tablename__ = "score_breakdowns"
    __table_args__ = (
        Index("ix_score_breakdowns_dataset_id", "dataset_id"),
        Index("ix_score_breakdowns_computed_at", "computed_at"),
    )

    id: Mapped[UUID] = uuid_pk()
    dataset_id: Mapped[UUID] = mapped_column(
        ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False
    )

    sample_score: Mapped[float] = mapped_column(Float, nullable=False)
    metadata_quality_score: Mapped[float] = mapped_column(Float, nullable=False)
    underexploration_score: Mapped[float] = mapped_column(Float, nullable=False)
    disease_relevance_score: Mapped[float] = mapped_column(Float, nullable=False)
    data_type_score: Mapped[float] = mapped_column(Float, nullable=False)
    recency_score: Mapped[float] = mapped_column(Float, nullable=False)
    final_score: Mapped[float] = mapped_column(Float, nullable=False)

    weights: Mapped[dict] = jsonb_field()
    components: Mapped[dict] = jsonb_field()
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    formula_version: Mapped[str] = mapped_column(String(16), nullable=False, default="v1")

    computed_at: Mapped[datetime] = created_at()

    dataset: Mapped[Dataset] = relationship(back_populates="score_breakdowns")
