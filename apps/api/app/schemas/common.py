from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any, TypeVar

from pydantic import BaseModel, ConfigDict, Field

T = TypeVar("T")

ApiModel_config = ConfigDict(
    populate_by_name=True,
    str_strip_whitespace=True,
    extra="forbid",
    from_attributes=True,
)


class ApiModel(BaseModel):
    model_config = ApiModel_config


class ErrorBody(ApiModel):
    code: str
    message: str
    details: dict[str, Any] = Field(default_factory=dict)


class ErrorResponse(ApiModel):
    error: ErrorBody


class Pagination(ApiModel):
    page: Annotated[int, Field(ge=1)] = 1
    page_size: Annotated[int, Field(ge=1, le=200)] = 20

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size

    @property
    def limit(self) -> int:
        return self.page_size


class PageMeta(ApiModel):
    page: int
    page_size: int
    total: int
    total_pages: int

    @classmethod
    def build(cls, *, page: int, page_size: int, total: int) -> PageMeta:
        total_pages = (total + page_size - 1) // page_size if page_size else 0
        return cls(page=page, page_size=page_size, total=total, total_pages=total_pages)


class PagedResponse[T](ApiModel):
    items: list[T]
    meta: PageMeta


class ProvenanceMeta(ApiModel):
    provider: str
    model: str
    task: str
    seed: int | None = None
    prompt_hash: str | None = None
    response_hash: str | None = None
    generated_at: datetime
    fallback_used: bool = False
    fallback_reason: str | None = None
