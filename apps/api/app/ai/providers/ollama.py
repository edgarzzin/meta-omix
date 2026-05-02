from __future__ import annotations

import time
from datetime import UTC, datetime
from typing import Literal

import httpx
import structlog
from tenacity import (
    AsyncRetrying,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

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
from app.config import settings
from app.errors import ProviderError, ProviderUnavailableError

logger = structlog.get_logger("metaomix.provider.ollama")


class OllamaProvider:
    name = "ollama"
    is_local = True

    def __init__(
        self,
        *,
        base_url: str | None = None,
        default_model: str | None = None,
        default_embed_model: str | None = None,
        timeout: int | None = None,
    ) -> None:
        self.base_url = (base_url or settings.ollama_base_url).rstrip("/")
        self.default_model = default_model or settings.ollama_default_model
        self.default_embed_model = default_embed_model or settings.ollama_default_embed_model
        self.timeout = timeout or settings.ollama_request_timeout_seconds
        self._client = httpx.AsyncClient(
            base_url=self.base_url,
            timeout=httpx.Timeout(self.timeout, connect=10.0),
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def health_check(self) -> ProviderHealth:
        try:
            r = await self._client.get("/api/tags", timeout=5.0)
            r.raise_for_status()
        except httpx.HTTPError as exc:
            return ProviderHealth(
                name=self.name,
                healthy=False,
                detail=f"{type(exc).__name__}: {exc}",
                checked_at=datetime.now(UTC),
            )
        return ProviderHealth(name=self.name, healthy=True, checked_at=datetime.now(UTC))

    async def supports(self, task: Literal["chat", "summarize", "embed"]) -> bool:
        return task in {"chat", "summarize", "embed"}

    async def _list_installed_models(self) -> list[str]:
        try:
            r = await self._client.get("/api/tags", timeout=5.0)
            r.raise_for_status()
        except httpx.HTTPError:
            return []
        data = r.json()
        return [m.get("name", "") for m in data.get("models", []) if m.get("name")]

    async def _resolve_chat_model(self, requested: str) -> str:
        installed = await self._list_installed_models()
        if not installed:
            return requested
        if requested in installed:
            return requested
        # Strip embed-only models from candidates.
        chat = [m for m in installed if "embed" not in m.lower() and "embedding" not in m.lower()]
        if not chat:
            return requested
        # Prefer the requested family (e.g. qwen2.5:7b → qwen3:8b).
        family = requested.split(":")[0].split("3")[0].split("2")[0].rstrip(".") or requested.split(":")[0]
        same_family = [m for m in chat if m.lower().startswith(family.lower())]
        chosen = (same_family or chat)[0]
        logger.info(
            "ollama_model_substituted",
            requested=requested,
            chosen=chosen,
            available=chat,
        )
        return chosen

    async def chat(self, request: ChatRequest) -> ChatResponse:
        model = await self._resolve_chat_model(request.model or self.default_model)
        payload = {
            "model": model,
            "messages": [{"role": m.role, "content": m.content} for m in request.messages],
            "stream": False,
            "options": {
                "temperature": request.temperature,
                "top_p": request.top_p,
                "num_predict": request.max_tokens,
            },
        }
        if request.seed is not None:
            payload["options"]["seed"] = request.seed
        if request.stop:
            payload["options"]["stop"] = request.stop

        start = time.perf_counter()
        try:
            async for attempt in AsyncRetrying(
                retry=retry_if_exception_type(
                    (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError)
                ),
                wait=wait_exponential(multiplier=1, min=1, max=8),
                stop=stop_after_attempt(3),
                reraise=True,
            ):
                with attempt:
                    response = await self._client.post("/api/chat", json=payload)
                    response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(
                f"Ollama call failed: {exc}",
                details={"endpoint": "/api/chat", "model": model},
                cause=exc,
            ) from exc

        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        message = data.get("message", {})

        return ChatResponse(
            content=message.get("content", ""),
            model=data.get("model", model),
            provider=self.name,
            finish_reason=data.get("done_reason"),
            prompt_tokens=data.get("prompt_eval_count"),
            completion_tokens=data.get("eval_count"),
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
                seed=request.seed,
                temperature=0.3,
            )
        )

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        model = request.model or self.default_embed_model
        embeddings: list[list[float]] = []
        start = time.perf_counter()
        for text in request.inputs:
            try:
                response = await self._client.post(
                    "/api/embeddings",
                    json={"model": model, "prompt": text},
                )
                response.raise_for_status()
            except httpx.HTTPError as exc:
                raise ProviderError(f"Ollama embeddings failed: {exc}", cause=exc) from exc
            data = response.json()
            embeddings.append(data["embedding"])
        dim = len(embeddings[0]) if embeddings else 0
        return EmbeddingResponse(
            embeddings=embeddings,
            model=model,
            provider=self.name,
            dimension=dim,
            elapsed_ms=int((time.perf_counter() - start) * 1000),
        )

    async def list_models(self) -> list[dict]:
        r = await self._client.get("/api/tags")
        r.raise_for_status()
        data = r.json()
        return data.get("models", [])

    async def pull_model(self, name: str) -> None:
        r = await self._client.post("/api/pull", json={"name": name, "stream": False})
        r.raise_for_status()

    async def pull_model_stream(self, name: str):
        async with self._client.stream(
            "POST",
            "/api/pull",
            json={"name": name, "stream": True},
            timeout=httpx.Timeout(None, connect=15.0),
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if line.strip():
                    yield line

    async def show_model(self, name: str) -> dict:
        r = await self._client.post("/api/show", json={"name": name})
        r.raise_for_status()
        return r.json()

    async def delete_model(self, name: str) -> None:
        r = await self._client.request("DELETE", "/api/delete", json={"name": name})
        r.raise_for_status()
