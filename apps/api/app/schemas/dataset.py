from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import Field

from app.schemas.common import ApiModel
from app.schemas.paper import PaperRead
from app.schemas.sample import SampleRead
from app.schemas.score import ScoreBreakdownRead

DataType = Literal[
    "RNA-seq",
    "scRNA-seq",
    "microarray",
    "microbiome",
    "proteomics",
    "metabolomics",
    "ChIP-seq",
    "ATAC-seq",
    "imaging",
    "clinical",
    "other",
]


class DatasetCore(ApiModel):
    source: str
    external_id: str
    title: str
    summary: str | None
    organism: str | None
    disease: str | None
    disease_category: str | None
    tissue: str | None
    data_type: str | None
    platform: str | None
    year: int | None
    sample_count: int
    raw_data_available: bool
    processed_data_available: bool
    citations_count: int
    papers_derived_count: int


class DatasetScores(ApiModel):
    sample_score: float | None
    metadata_quality_score: float | None
    underexploration_score: float | None
    disease_relevance_score: float | None
    data_type_score: float | None
    recency_score: float | None
    opportunity_score: float | None
    difficulty_score: float | None


class DatasetRead(DatasetCore, DatasetScores):
    id: UUID
    score_explanation: str | None
    why_interesting: str | None
    why_underexplored: str | None
    suggested_analyses: list[str]
    limitations: str | None
    source_url: str | None
    raw_files_url: str | None
    embedding_model: str | None
    embedding_provider: str | None
    embedded_at: datetime | None
    indexed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class DatasetListItem(ApiModel):
    id: UUID
    source: str
    external_id: str
    stable_id: str
    title: str
    summary_excerpt: str | None
    organism: str | None
    disease: str | None
    disease_category: str | None
    tissue: str | None
    data_type: str | None
    year: int | None
    sample_count: int
    citations_count: int
    opportunity_score: float | None
    difficulty_score: float | None
    why_interesting: str | None
    tags: list[str] = Field(default_factory=list)


class DatasetDetailRead(DatasetRead):
    samples: list[SampleRead] = Field(default_factory=list)
    papers: list[PaperRead] = Field(default_factory=list)
    score_breakdowns: list[ScoreBreakdownRead] = Field(default_factory=list)


class DatasetUpdate(ApiModel):
    summary: str | None = None
    disease: str | None = None
    disease_category: str | None = None
    tissue: str | None = None
    data_type: str | None = None
    year: Annotated[int, Field(ge=1900, le=2100)] | None = None


class DatasetIngestRequest(ApiModel):
    source: Literal["GEO", "SRA", "ArrayExpress", "Zenodo", "EuropePMC"] = "GEO"
    term: Annotated[str, Field(min_length=2, max_length=256)]
    max_results: Annotated[int, Field(ge=1, le=2000)] = 100
    organism: str | None = None
    data_type: DataType | None = None
    min_year: int | None = None
    max_year: int | None = None
