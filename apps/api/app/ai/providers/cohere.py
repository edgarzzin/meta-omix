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

logger = structlog.get_logger("metaomix.provider.cohere")

DEFAULT_CHAT_MODEL = "command-r-plus-08-2024"
DEFAULT_EMBED_MODEL = "embed-multilingual-v3.0"
DEFAULT_RERANK_MODEL = "rerank-multilingual-v3.0"


class CohereProvider:
    """Cohere v2 chat + embed + rerank API."""

    name = "cohere"
    is_local = False

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = "https://api.cohere.com/v2",
        default_model: str = DEFAULT_CHAT_MODEL,
        default_embed_model: str = DEFAULT_EMBED_MODEL,
        default_rerank_model: str = DEFAULT_RERANK_MODEL,
    ) -> None:
        self._api_key = api_key
        self.default_model = default_model
        self.default_embed_model = default_embed_model
        self.default_rerank_model = default_rerank_model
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
                    detail="Invalid Cohere API key.",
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
        messages = [
            {"role": m.role if m.role != "tool" else "user", "content": m.content}
            for m in request.messages
        ]
        payload = {
            "model": model,
            "messages": messages,
            "temperature": request.temperature,
            "p": request.top_p,
            "max_tokens": request.max_tokens,
        }
        if request.seed is not None:
            payload["seed"] = request.seed
        if request.stop:
            payload["stop_sequences"] = request.stop

        start = time.perf_counter()
        try:
            response = await self._client.post("/chat", json=payload)
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(f"Cohere call failed: {exc}", cause=exc) from exc
        if response.status_code == 401:
            raise ProviderInvalidKeyError("Invalid Cohere API key.")
        if response.status_code == 429:
            raise ProviderUnavailableError("Cohere rate-limited the request.")
        if response.status_code >= 400:
            raise ProviderError(
                f"Cohere returned {response.status_code}",
                details={"body": response.text[:500]},
            )
        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        message = data.get("message", {})
        content_blocks = message.get("content") or []
        text = "".join(b.get("text", "") for b in content_blocks if b.get("type") == "text")
        usage = data.get("usage", {}).get("tokens", {})
        return ChatResponse(
            content=text,
            model=model,
            provider=self.name,
            finish_reason=data.get("finish_reason"),
            prompt_tokens=usage.get("input_tokens"),
            completion_tokens=usage.get("output_tokens"),
            elapsed_ms=elapsed_ms,
            seed=request.seed,
            raw={k: v for k, v in data.items() if k != "message"},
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
                "/embed",
                json={
                    "texts": request.inputs,
                    "model": model,
                    "input_type": "search_document",
                    "embedding_types": ["float"],
                },
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ProviderError(f"Cohere embeddings failed: {exc}", cause=exc) from exc
        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        floats = (data.get("embeddings") or {}).get("float") or []
        dim = len(floats[0]) if floats else 0
        return EmbeddingResponse(
            embeddings=floats,
            model=model,
            provider=self.name,
            dimension=dim,
            elapsed_ms=elapsed_ms,
        )

    async def rerank(
        self,
        *,
        query: str,
        documents: list[str],
        model: str | None = None,
        top_n: int | None = None,
    ) -> list[tuple[int, float]]:
        """Cohere rerank — return [(doc_index, relevance_score)] descending."""
        try:
            response = await self._client.post(
                "/rerank",
                json={
                    "model": model or self.default_rerank_model,
                    "query": query,
                    "documents": documents,
                    "top_n": top_n or len(documents),
                },
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ProviderError(f"Cohere rerank failed: {exc}", cause=exc) from exc
        results = response.json().get("results") or []
        return [(r["index"], float(r["relevance_score"])) for r in results]
