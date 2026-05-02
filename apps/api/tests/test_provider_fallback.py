from __future__ import annotations

from typing import Literal

import pytest

from app.ai.providers.base import (
    ChatMessage,
    ChatRequest,
    ChatResponse,
    EmbeddingRequest,
    EmbeddingResponse,
    ProviderHealth,
    SummarizeRequest,
)
from app.ai.providers.registry import ProviderRegistry
from app.errors import ProviderUnavailableError


class _FailingProvider:
    name = "failing"
    is_local = False

    async def health_check(self) -> ProviderHealth:
        return ProviderHealth(name=self.name, healthy=False, detail="never works")

    async def supports(self, task: Literal["chat", "summarize", "embed"]) -> bool:
        return True

    async def chat(self, request: ChatRequest) -> ChatResponse:
        raise ProviderUnavailableError("simulated failure")

    async def summarize(self, request: SummarizeRequest) -> ChatResponse:
        raise ProviderUnavailableError("simulated failure")

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        raise ProviderUnavailableError("simulated failure")

    async def close(self) -> None:
        return None


class _GoodProvider:
    def __init__(self, name: str) -> None:
        self.name = name
        self.is_local = name in {"local", "ollama"}

    async def health_check(self) -> ProviderHealth:
        return ProviderHealth(name=self.name, healthy=True)

    async def supports(self, task: Literal["chat", "summarize", "embed"]) -> bool:
        return True

    async def chat(self, request: ChatRequest) -> ChatResponse:
        return ChatResponse(
            content="ok",
            model=f"{self.name}-model",
            provider=self.name,
            finish_reason="stop",
            prompt_tokens=1,
            completion_tokens=1,
            elapsed_ms=1,
            seed=request.seed,
        )

    async def summarize(self, request: SummarizeRequest) -> ChatResponse:
        return await self.chat(
            ChatRequest(
                messages=[ChatMessage(role="user", content=request.text)],
                max_tokens=request.max_tokens,
                seed=request.seed,
            )
        )

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        return EmbeddingResponse(
            embeddings=[[0.1, 0.2] for _ in request.inputs],
            model=f"{self.name}-emb",
            provider=self.name,
            dimension=2,
            elapsed_ms=1,
        )

    async def close(self) -> None:
        return None


@pytest.mark.asyncio
async def test_fallback_marks_response() -> None:
    registry = ProviderRegistry()
    registry._providers = {  # type: ignore[attr-defined]
        "anthropic": _FailingProvider(),
        "ollama": _GoodProvider("ollama"),
    }
    out = await registry.chat_with_fallback(
        ChatRequest(messages=[ChatMessage(role="user", content="x")], max_tokens=4),
        preferred="anthropic",
    )
    assert out.fallback_used is True
    assert out.preferred_provider == "anthropic"
    assert "simulated" in (out.fallback_reason or "")
    assert out.provider == "ollama"


@pytest.mark.asyncio
async def test_no_fallback_when_preferred_works() -> None:
    registry = ProviderRegistry()
    registry._providers = {  # type: ignore[attr-defined]
        "ollama": _GoodProvider("ollama"),
    }
    out = await registry.chat_with_fallback(
        ChatRequest(messages=[ChatMessage(role="user", content="x")], max_tokens=4),
        preferred="ollama",
    )
    assert out.fallback_used is False
    assert out.fallback_reason is None
