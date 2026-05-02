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

logger = structlog.get_logger("metaomix.provider.mistral")

DEFAULT_CHAT_MODEL = "mistral-large-latest"
DEFAULT_EMBED_MODEL = "mistral-embed"


class MistralProvider:
    name = "mistral"
    is_local = False

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = "https://api.mistral.ai/v1",
        default_model: str = DEFAULT_CHAT_MODEL,
        default_embed_model: str = DEFAULT_EMBED_MODEL,
    ) -> None:
        self._api_key = api_key
        self.default_model = default_model
        self.default_embed_model = default_embed_model
        self._client = httpx.AsyncClient(
            base_url=base_url,
            timeout=httpx.Timeout(120.0, connect=15.0),
            headers={
                "authorization": f"Bearer {api_key}",
                "content-type": "application/json",
                "accept": "application/json",
            },
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def health_check(self) -> ProviderHealth:
        try:
            r = await self._client.get("/models", timeout=10.0)
            if r.status_code == 401:
                return ProviderHealth(
                    name=self.name,
                    healthy=False,
                    detail="Invalid Mistral API key.",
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
        return task in {"chat", "summarize", "embed"}

    async def chat(self, request: ChatRequest) -> ChatResponse:
        model = request.model or self.default_model
        payload = {
            "model": model,
            "messages": [{"role": m.role, "content": m.content} for m in request.messages],
            "temperature": request.temperature,
            "top_p": request.top_p,
            "max_tokens": request.max_tokens,
        }
        if request.seed is not None:
            payload["random_seed"] = request.seed
        if request.stop:
            payload["stop"] = request.stop

        start = time.perf_counter()
        try:
            response = await self._client.post("/chat/completions", json=payload)
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(f"Mistral call failed: {exc}", cause=exc) from exc

        if response.status_code == 401:
            raise ProviderInvalidKeyError("Invalid Mistral API key.")
        if response.status_code == 429:
            raise ProviderUnavailableError("Mistral rate-limited the request.")
        if response.status_code >= 400:
            raise ProviderError(
                f"Mistral returned {response.status_code}",
                details={"body": response.text[:500]},
            )

        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        choice = data["choices"][0]
        usage = data.get("usage", {})
        return ChatResponse(
            content=choice["message"]["content"],
            model=data.get("model", model),
            provider=self.name,
            finish_reason=choice.get("finish_reason"),
            prompt_tokens=usage.get("prompt_tokens"),
            completion_tokens=usage.get("completion_tokens"),
            elapsed_ms=elapsed_ms,
            seed=request.seed,
            raw={k: v for k, v in data.items() if k != "choices"},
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
        model = request.model or self.default_embed_model
        start = time.perf_counter()
        try:
            response = await self._client.post(
                "/embeddings",
                json={"input": request.inputs, "model": model},
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ProviderError(f"Mistral embeddings failed: {exc}", cause=exc) from exc

        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        embeddings = [item["embedding"] for item in data["data"]]
        dim = len(embeddings[0]) if embeddings else 0
        return EmbeddingResponse(
            embeddings=embeddings,
            model=data.get("model", model),
            provider=self.name,
            dimension=dim,
            elapsed_ms=elapsed_ms,
        )
