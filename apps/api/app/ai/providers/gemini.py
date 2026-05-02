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

logger = structlog.get_logger("metaomix.provider.gemini")

DEFAULT_CHAT_MODEL = "gemini-2.0-flash"
DEFAULT_EMBED_MODEL = "text-embedding-004"


class GeminiProvider:
    """Google Gemini via the public Generative Language API.

    Endpoint shape: `POST /v1beta/models/{model}:generateContent?key=...`.
    The request body uses Google's `contents`/`parts` schema; we map our
    canonical `ChatRequest` to it. System messages are concatenated into a
    `system_instruction` block.
    """

    name = "gemini"
    is_local = False

    def __init__(
        self,
        api_key: str,
        *,
        base_url: str = "https://generativelanguage.googleapis.com/v1beta",
        default_model: str = DEFAULT_CHAT_MODEL,
        default_embed_model: str = DEFAULT_EMBED_MODEL,
    ) -> None:
        self._api_key = api_key
        self.default_model = default_model
        self.default_embed_model = default_embed_model
        self._client = httpx.AsyncClient(
            base_url=base_url,
            timeout=httpx.Timeout(120.0, connect=15.0),
            headers={"content-type": "application/json"},
        )

    async def close(self) -> None:
        await self._client.aclose()

    async def health_check(self) -> ProviderHealth:
        try:
            r = await self._client.get(
                "/models", params={"key": self._api_key}, timeout=10.0
            )
            if r.status_code in (401, 403):
                return ProviderHealth(
                    name=self.name,
                    healthy=False,
                    detail="Invalid Gemini API key.",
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
        contents: list[dict] = []
        system_text: list[str] = []
        for m in request.messages:
            if m.role == "system":
                system_text.append(m.content)
                continue
            role = "model" if m.role == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": m.content}]})

        body: dict = {
            "contents": contents or [{"role": "user", "parts": [{"text": ""}]}],
            "generationConfig": {
                "temperature": request.temperature,
                "topP": request.top_p,
                "maxOutputTokens": request.max_tokens,
            },
        }
        if system_text:
            body["systemInstruction"] = {"parts": [{"text": "\n\n".join(system_text)}]}
        if request.stop:
            body["generationConfig"]["stopSequences"] = request.stop

        start = time.perf_counter()
        try:
            response = await self._client.post(
                f"/models/{model}:generateContent",
                params={"key": self._api_key},
                json=body,
            )
        except httpx.HTTPError as exc:
            raise ProviderUnavailableError(f"Gemini call failed: {exc}", cause=exc) from exc

        if response.status_code in (401, 403):
            raise ProviderInvalidKeyError("Invalid Gemini API key.")
        if response.status_code == 429:
            raise ProviderUnavailableError("Gemini rate-limited the request.")
        if response.status_code >= 400:
            raise ProviderError(
                f"Gemini returned {response.status_code}",
                details={"body": response.text[:500]},
            )

        data = response.json()
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        candidates = data.get("candidates") or []
        text = ""
        finish_reason = None
        if candidates:
            cand = candidates[0]
            finish_reason = cand.get("finishReason")
            for part in (cand.get("content") or {}).get("parts", []):
                text += part.get("text", "")
        usage = data.get("usageMetadata", {})
        return ChatResponse(
            content=text,
            model=model,
            provider=self.name,
            finish_reason=finish_reason,
            prompt_tokens=usage.get("promptTokenCount"),
            completion_tokens=usage.get("candidatesTokenCount"),
            elapsed_ms=elapsed_ms,
            seed=request.seed,
            raw={k: v for k, v in data.items() if k != "candidates"},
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
        embeddings: list[list[float]] = []
        try:
            for text in request.inputs:
                response = await self._client.post(
                    f"/models/{model}:embedContent",
                    params={"key": self._api_key},
                    json={
                        "model": f"models/{model}",
                        "content": {"parts": [{"text": text}]},
                    },
                )
                response.raise_for_status()
                data = response.json()
                vec = (data.get("embedding") or {}).get("values") or []
                embeddings.append(vec)
        except httpx.HTTPError as exc:
            raise ProviderError(f"Gemini embeddings failed: {exc}", cause=exc) from exc
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        dim = len(embeddings[0]) if embeddings else 0
        return EmbeddingResponse(
            embeddings=embeddings,
            model=model,
            provider=self.name,
            dimension=dim,
            elapsed_ms=elapsed_ms,
        )
