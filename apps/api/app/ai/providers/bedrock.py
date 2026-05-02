from __future__ import annotations

import json
import time
from datetime import UTC, datetime
from typing import Any, Literal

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

logger = structlog.get_logger("metaomix.provider.bedrock")

DEFAULT_MODEL = "anthropic.claude-3-5-sonnet-20241022-v2:0"


class BedrockProvider:
    """AWS Bedrock chat via the `InvokeModel` API.

    boto3 is synchronous; we wrap each call in `anyio.to_thread.run_sync` so
    the rest of the FastAPI / Celery code stays async-clean. Authentication
    relies on the standard boto3 credential resolution chain (env vars,
    `~/.aws/credentials`, IAM instance profiles, etc.). The user persists
    `aws_access_key_id`, `aws_secret_access_key`, optional
    `aws_session_token` and `region_name` via the BYOK panel — we re-build
    a client per provider instance.
    """

    name = "bedrock"
    is_local = False

    def __init__(
        self,
        *,
        aws_access_key_id: str,
        aws_secret_access_key: str,
        region_name: str = "us-east-1",
        aws_session_token: str | None = None,
        default_model: str = DEFAULT_MODEL,
    ) -> None:
        try:
            import boto3
            from botocore.config import Config
        except ImportError as exc:  # pragma: no cover
            raise ProviderError("boto3 is required for the Bedrock provider.") from exc
        self.default_model = default_model
        self._client = boto3.client(
            "bedrock-runtime",
            region_name=region_name,
            aws_access_key_id=aws_access_key_id,
            aws_secret_access_key=aws_secret_access_key,
            aws_session_token=aws_session_token,
            config=Config(retries={"max_attempts": 3, "mode": "standard"}),
        )

    async def close(self) -> None:
        # boto3 clients have no async close; rely on GC.
        return None

    async def health_check(self) -> ProviderHealth:
        try:
            await self.chat(
                ChatRequest(
                    messages=[ChatMessage(role="user", content="ping")],
                    max_tokens=8,
                    temperature=0.0,
                )
            )
        except ProviderInvalidKeyError as exc:
            return ProviderHealth(
                name=self.name,
                healthy=False,
                detail=str(exc),
                checked_at=datetime.now(UTC),
            )
        except Exception as exc:  # noqa: BLE001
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
        import anyio

        model = request.model or self.default_model
        body = self._build_body(model, request)
        start = time.perf_counter()
        try:
            response = await anyio.to_thread.run_sync(
                lambda: self._client.invoke_model(
                    modelId=model,
                    contentType="application/json",
                    accept="application/json",
                    body=json.dumps(body),
                )
            )
        except Exception as exc:
            self._raise_friendly(exc)
        payload_bytes = response["body"].read()
        data = json.loads(payload_bytes)
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        text, finish_reason, usage = self._extract(data, model)
        return ChatResponse(
            content=text,
            model=model,
            provider=self.name,
            finish_reason=finish_reason,
            prompt_tokens=usage.get("input_tokens"),
            completion_tokens=usage.get("output_tokens"),
            elapsed_ms=elapsed_ms,
            seed=request.seed,
            raw={"model_id": model},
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
            "Bedrock provider exposes chat only; use Anthropic/OpenAI for embeddings.",
            code="provider_does_not_support",
        )

    @staticmethod
    def _build_body(model: str, request: ChatRequest) -> dict:
        if model.startswith("anthropic."):
            system = "\n\n".join(m.content for m in request.messages if m.role == "system")
            non_system = [m for m in request.messages if m.role != "system"]
            body: dict[str, Any] = {
                "anthropic_version": "bedrock-2023-05-31",
                "max_tokens": request.max_tokens,
                "temperature": request.temperature,
                "top_p": request.top_p,
                "messages": [
                    {"role": m.role if m.role != "tool" else "user", "content": m.content}
                    for m in non_system
                ],
            }
            if system:
                body["system"] = system
            if request.stop:
                body["stop_sequences"] = request.stop
            return body
        if model.startswith("meta.llama"):
            prompt = "\n\n".join(f"[{m.role}] {m.content}" for m in request.messages)
            return {
                "prompt": prompt,
                "temperature": request.temperature,
                "top_p": request.top_p,
                "max_gen_len": request.max_tokens,
            }
        # Generic fallback for Mistral on Bedrock and friends.
        return {
            "prompt": "\n\n".join(m.content for m in request.messages),
            "max_tokens": request.max_tokens,
            "temperature": request.temperature,
            "top_p": request.top_p,
        }

    @staticmethod
    def _extract(data: dict, model: str) -> tuple[str, str | None, dict]:
        if model.startswith("anthropic."):
            blocks = data.get("content") or []
            text = "".join(b.get("text", "") for b in blocks if b.get("type") == "text")
            return text, data.get("stop_reason"), data.get("usage", {})
        if model.startswith("meta.llama"):
            return data.get("generation", ""), data.get("stop_reason"), {
                "input_tokens": data.get("prompt_token_count"),
                "output_tokens": data.get("generation_token_count"),
            }
        # generic
        return (
            data.get("output_text") or data.get("completion") or "",
            data.get("stop_reason"),
            {},
        )

    @staticmethod
    def _raise_friendly(exc: BaseException) -> None:
        msg = str(exc)
        from botocore.exceptions import ClientError

        if isinstance(exc, ClientError):
            code = exc.response.get("Error", {}).get("Code", "")
            if code in ("UnauthorizedOperation", "InvalidSignatureException", "AccessDeniedException"):
                raise ProviderInvalidKeyError("Invalid AWS credentials for Bedrock.") from exc
            if code in ("ThrottlingException", "TooManyRequestsException"):
                raise ProviderUnavailableError("Bedrock throttled the request.") from exc
            raise ProviderError(f"Bedrock returned {code}: {msg}") from exc
        raise ProviderUnavailableError(f"Bedrock call failed: {msg}", cause=exc) from exc
