from __future__ import annotations

from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Literal, Protocol, runtime_checkable

if TYPE_CHECKING:
    from datetime import datetime

Role = Literal["system", "user", "assistant", "tool"]


@dataclass(slots=True)
class ChatMessage:
    role: Role
    content: str


@dataclass(slots=True)
class ChatRequest:
    messages: list[ChatMessage]
    model: str | None = None
    max_tokens: int = 1024
    temperature: float = 0.2
    top_p: float = 0.95
    seed: int | None = None
    stop: list[str] = field(default_factory=list)


@dataclass(slots=True)
class ChatResponse:
    content: str
    model: str
    provider: str
    finish_reason: str | None
    prompt_tokens: int | None
    completion_tokens: int | None
    elapsed_ms: int
    seed: int | None
    raw: dict = field(default_factory=dict)
    fallback_used: bool = False
    fallback_reason: str | None = None
    preferred_provider: str | None = None


@dataclass(slots=True)
class SummarizeRequest:
    text: str
    instructions: str | None = None
    style: Literal["overview", "analysis", "biomarker", "reanalysis-plan"] = "overview"
    locale: Literal["en", "pt-BR"] = "en"
    max_tokens: int = 1024
    seed: int | None = None
    model: str | None = None


@dataclass(slots=True)
class EmbeddingRequest:
    inputs: list[str]
    model: str | None = None


@dataclass(slots=True)
class EmbeddingResponse:
    embeddings: list[list[float]]
    model: str
    provider: str
    dimension: int
    elapsed_ms: int


@dataclass(slots=True)
class ProviderHealth:
    name: str
    healthy: bool
    detail: str | None = None
    checked_at: datetime | None = None


@runtime_checkable
class Provider(Protocol):
    name: str
    is_local: bool

    async def health_check(self) -> ProviderHealth: ...

    async def supports(self, task: Literal["chat", "summarize", "embed"]) -> bool: ...

    async def chat(self, request: ChatRequest) -> ChatResponse: ...

    async def summarize(self, request: SummarizeRequest) -> ChatResponse: ...

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse: ...

    async def close(self) -> None: ...
