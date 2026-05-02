from __future__ import annotations

import time
from datetime import UTC, datetime
from typing import Literal

import httpx
import structlog

from app.ai.prompts.scope_guard import SCOPE_GUARD_SYSTEM_PROMPT
from app.ai.providers.base import (
    ChatMessage,
    ChatRequest,
    ChatResponse,
    EmbeddingRequest,
    EmbeddingResponse,
    ProviderHealth,
    SummarizeRequest,
)
from app.errors import ProviderError, ProviderInvalidKeyError, ProviderUnavailableError

logger = structlog.get_logger("metaomix.provider.anthropic")

DEFAULT_MODEL = "claude-haiku-4-5"


class AnthropicProvider:
    name = "anthropic"
    is_local = False

    def __init__(self, api_key: str, *, default_model: str = DEFAULT_MODEL) -> None:
        self._api_key = api_key
        self.default_model = default_model
        self._client = httpx.AsyncClient(
            base_url="https://api.anthropic.com",
            timeout=httpx.Timeout(120.0, connect=15.0),
            headers={
                "x-api-key": api_key,
                "anthropic-version": "2023-06-01",
                "content-type": "application/json",
            },
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def health_check(self) -> ProviderHealth:
        try:
            r = await self._client.get("/v1/models", timeout=10.0)
            if r.status_code == 401:
                return ProviderHealth(
                    name=self.name,
                    healthy=False,
                    detail="Invalid API key.",
                    checked_at=datetime.now(UTC),
                )
            r.raise_for_status()
        except httpx.HTTPError as exc:
            return ProviderHealth(
                name=self.name,
                healthy=False,
                detail=str(exc),
                checked_at=datetime.now(UTC),
            )
        return ProviderHealth(name=self.name, healthy=True, checked_at=datetime.now(UTC))

    async def supports(self, task: Literal["chat", "summarize", "embed"]) -> bool:
        return task in {"chat", "summarize"}

    async def chat(self, request: ChatRequest) -> ChatResponse:
        model = request.model or self.default_model
        system_messages = [m.content for m in request.messages if m.role == "system"]
        non_system = [m for m in request.messages if m.role != "system"]

        payload = {
            "model": model,
            "max_tokens": request.max_tokens,
            "temperature": request.temperature,
            "top_p": request.top_p,
            "messages": [
                {"role": m.role if m.role != "tool" else "user", "content": m.content}
                for m in non_system
            ],
        }
        if system_messages:
            payload["system"] = "\n\n".join(system_messages)
        if request.stop:
            payload["stop_sequences"] = request.stop

        start = time.perf_counter()
        try:
            response = await self._client.post("/v1/messages", json=payload)
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(f"Anthropic call failed: {exc}", cause=exc) from exc

        if response.status_code == 401:
            raise ProviderInvalidKeyError("Invalid Anthropic API key.")
        if response.status_code == 429:
            raise ProviderUnavailableError("Anthropic rate-limited the request.")
        if response.status_code >= 400:
            raise ProviderError(
                f"Anthropic returned {response.status_code}",
                details={"body": response.text[:500]},
            )

        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        content_blocks = data.get("content", [])
        text = "".join(b.get("text", "") for b in content_blocks if b.get("type") == "text")
        usage = data.get("usage", {})
        return ChatResponse(
            content=text,
            model=data.get("model", model),
            provider=self.name,
            finish_reason=data.get("stop_reason"),
            prompt_tokens=usage.get("input_tokens"),
            completion_tokens=usage.get("output_tokens"),
            elapsed_ms=elapsed_ms,
            seed=request.seed,
            raw={k: v for k, v in data.items() if k != "content"},
        )

    async def summarize(self, request: SummarizeRequest) -> ChatResponse:
        from app.ai.prompts.summarize import build_summarize_messages

        messages = [
            ChatMessage(role="system", content=SCOPE_GUARD_SYSTEM_PROMPT),
            *build_summarize_messages(
                text=request.text,
                style=request.style,
                locale=request.locale,
                instructions=request.instructions,
            ),
        ]
        return await self.chat(
            ChatRequest(
                messages=messages,
                model=request.model or self.default_model,
                max_tokens=request.max_tokens,
                temperature=0.3,
                seed=request.seed,
            )
        )

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        raise ProviderError(
            "Anthropic does not provide an embeddings API. Use a local or alternate provider.",
            code="provider_does_not_support",
        )
