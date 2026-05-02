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

logger = structlog.get_logger("metaomix.provider.azure_openai")

DEFAULT_API_VERSION = "2024-08-01-preview"


class AzureOpenAIProvider:
    """Azure-hosted OpenAI deployments.

    Azure exposes per-deployment URLs:
      `{endpoint}/openai/deployments/{deployment_name}/chat/completions?api-version=...`

    BYOK persistence shape (in `UserSecret.extra`):
      {
        "endpoint": "https://my-resource.openai.azure.com",
        "deployment_name": "gpt-4o-mini",
        "embed_deployment_name": "text-embedding-3-small",
        "api_version": "2024-08-01-preview"
      }
    """

    name = "azure_openai"
    is_local = False

    def __init__(
        self,
        api_key: str,
        *,
        endpoint: str,
        deployment_name: str,
        embed_deployment_name: str | None = None,
        api_version: str = DEFAULT_API_VERSION,
    ) -> None:
        if not endpoint:
            raise ProviderError("Azure OpenAI requires an `endpoint`.")
        if not deployment_name:
            raise ProviderError("Azure OpenAI requires a `deployment_name`.")
        self._api_key = api_key
        self._endpoint = endpoint.rstrip("/")
        self._deployment = deployment_name
        self._embed_deployment = embed_deployment_name
        self._api_version = api_version
        self._client = httpx.AsyncClient(
            timeout=httpx.Timeout(120.0, connect=15.0),
            headers={
                "api-key": api_key,
                "content-type": "application/json",
            },
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def health_check(self) -> ProviderHealth:
        try:
            r = await self._client.get(
                f"{self._endpoint}/openai/models",
                params={"api-version": self._api_version},
                timeout=10.0,
            )
            if r.status_code in (401, 403):
                return ProviderHealth(
                    name=self.name,
                    healthy=False,
                    detail="Invalid Azure OpenAI key.",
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
        if task == "embed":
            return self._embed_deployment is not None
        return True

    async def chat(self, request: ChatRequest) -> ChatResponse:
        url = (
            f"{self._endpoint}/openai/deployments/{self._deployment}/chat/completions"
            f"?api-version={self._api_version}"
        )
        payload = {
            "messages": [{"role": m.role, "content": m.content} for m in request.messages],
            "temperature": request.temperature,
            "top_p": request.top_p,
            "max_tokens": request.max_tokens,
        }
        if request.seed is not None:
            payload["seed"] = request.seed
        if request.stop:
            payload["stop"] = request.stop

        start = time.perf_counter()
        try:
            response = await self._client.post(url, json=payload)
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(f"Azure OpenAI call failed: {exc}", cause=exc) from exc
        if response.status_code in (401, 403):
            raise ProviderInvalidKeyError("Invalid Azure OpenAI key.")
        if response.status_code == 429:
            raise ProviderUnavailableError("Azure OpenAI rate-limited the request.")
        if response.status_code >= 400:
            raise ProviderError(
                f"Azure OpenAI returned {response.status_code}",
                details={"body": response.text[:500]},
            )
        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        choice = data["choices"][0]
        usage = data.get("usage", {})
        return ChatResponse(
            content=choice["message"]["content"],
            model=data.get("model", self._deployment),
            provider=self.name,
            finish_reason=choice.get("finish_reason"),
            prompt_tokens=usage.get("prompt_tokens"),
            completion_tokens=usage.get("completion_tokens"),
            elapsed_ms=elapsed_ms,
            seed=request.seed,
            raw={"deployment": self._deployment},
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
                model=request.model or self._deployment,
                max_tokens=request.max_tokens,
                temperature=0.3,
                seed=request.seed,
            )
        )

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        if not self._embed_deployment:
            raise ProviderError(
                "Azure OpenAI provider was created without an embed_deployment_name.",
                code="provider_does_not_support",
            )
        url = (
            f"{self._endpoint}/openai/deployments/{self._embed_deployment}/embeddings"
            f"?api-version={self._api_version}"
        )
        start = time.perf_counter()
        try:
            response = await self._client.post(url, json={"input": request.inputs})
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise ProviderError(f"Azure OpenAI embeddings failed: {exc}", cause=exc) from exc
        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        embeddings = [item["embedding"] for item in data["data"]]
        dim = len(embeddings[0]) if embeddings else 0
        return EmbeddingResponse(
            embeddings=embeddings,
            model=data.get("model", self._embed_deployment),
            provider=self.name,
            dimension=dim,
            elapsed_ms=elapsed_ms,
        )
