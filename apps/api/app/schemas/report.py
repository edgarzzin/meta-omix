from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.common import ApiModel, ProvenanceMeta


class ReportCreate(ApiModel):
    dataset_id: UUID
    style: Literal["overview", "analysis-suggestions", "biomarker", "reanalysis-plan"] = "overview"
    audience: Literal["researcher", "student", "general"] = "researcher"
    locale: Literal["en", "pt-BR"] = "en"
    provider: str | None = None
    model: str | None = None
    seed: int | None = Field(default=None, ge=0)


class ReportRead(ApiModel):
    id: UUID
    dataset_id: UUID
    title: str
    body_markdown: str
    summary: str | None
    provenance: ProvenanceMeta
    sections: dict
    created_at: datetime
