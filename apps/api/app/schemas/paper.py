from __future__ import annotations

from datetime import datetime
from uuid import UUID

from app.schemas.common import ApiModel


class PaperRead(ApiModel):
    id: UUID
    pmid: str
    doi: str | None
    title: str
    abstract: str | None
    journal: str | None
    year: int | None
    authors: list[str]
    mesh_terms: list[str]
    citations_count: int
    relative_citation_ratio: float | None
    fetched_at: datetime | None
    created_at: datetime
    updated_at: datetime
