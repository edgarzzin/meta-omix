from __future__ import annotations

from typing import Annotated, Literal

from pydantic import Field

from app.schemas.common import ApiModel, PageMeta
from app.schemas.dataset import DatasetListItem

SortField = Literal[
    "opportunity_score",
    "sample_count",
    "year",
    "citations_count",
    "metadata_quality_score",
    "recency_score",
]
SortOrder = Literal["asc", "desc"]


class RangeFilter(ApiModel):
    min: int | None = None
    max: int | None = None


class SearchQuery(ApiModel):
    q: str | None = None
    semantic: bool = True
    diseases: list[str] = Field(default_factory=list)
    organisms: list[str] = Field(default_factory=list)
    tissues: list[str] = Field(default_factory=list)
    data_types: list[str] = Field(default_factory=list)
    sources: list[str] = Field(default_factory=list)
    samples: RangeFilter | None = None
    year: RangeFilter | None = None
    citations: RangeFilter | None = None
    opportunity_score: RangeFilter | None = None
    requires_raw: bool | None = None
    sort_by: SortField = "opportunity_score"
    sort_order: SortOrder = "desc"
    page: Annotated[int, Field(ge=1)] = 1
    page_size: Annotated[int, Field(ge=1, le=100)] = 20


class SearchFacetValue(ApiModel):
    value: str
    count: int


class SearchFacet(ApiModel):
    field: str
    values: list[SearchFacetValue]


class SearchResponse(ApiModel):
    items: list[DatasetListItem]
    meta: PageMeta
    facets: list[SearchFacet] = Field(default_factory=list)
    query: SearchQuery
    used_semantic: bool
    elapsed_ms: int
