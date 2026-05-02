from __future__ import annotations

from datetime import datetime
from uuid import UUID

from app.schemas.common import ApiModel


class SampleRead(ApiModel):
    id: UUID
    dataset_id: UUID
    external_id: str
    title: str | None
    organism: str | None
    tissue: str | None
    cell_type: str | None
    condition: str | None
    treatment: str | None
    age: str | None
    sex: str | None
    metadata_raw: dict
    created_at: datetime
