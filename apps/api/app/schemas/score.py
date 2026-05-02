from __future__ import annotations

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import Field

from app.schemas.common import ApiModel


class ScoreWeights(ApiModel):
    sample: Annotated[float, Field(ge=0, le=1)] = 0.25
    metadata: Annotated[float, Field(ge=0, le=1)] = 0.25
    underexploration: Annotated[float, Field(ge=0, le=1)] = 0.20
    disease: Annotated[float, Field(ge=0, le=1)] = 0.15
    data_type: Annotated[float, Field(ge=0, le=1)] = 0.10
    recency: Annotated[float, Field(ge=0, le=1)] = 0.05

    def total(self) -> float:
        return (
            self.sample
            + self.metadata
            + self.underexploration
            + self.disease
            + self.data_type
            + self.recency
        )


class ComponentBreakdown(ApiModel):
    raw_value: float
    normalized_score: Annotated[float, Field(ge=0, le=100)]
    weight: Annotated[float, Field(ge=0, le=1)]
    weighted_contribution: Annotated[float, Field(ge=0, le=100)]
    rationale: str | None = None


class OpportunityComponents(ApiModel):
    sample: ComponentBreakdown
    metadata: ComponentBreakdown
    underexploration: ComponentBreakdown
    disease: ComponentBreakdown
    data_type: ComponentBreakdown
    recency: ComponentBreakdown


class ScoreBreakdownRead(ApiModel):
    id: UUID
    dataset_id: UUID
    sample_score: float
    metadata_quality_score: float
    underexploration_score: float
    disease_relevance_score: float
    data_type_score: float
    recency_score: float
    final_score: Annotated[float, Field(ge=0, le=100)]
    weights: dict
    components: dict
    explanation: str | None
    formula_version: str
    computed_at: datetime
