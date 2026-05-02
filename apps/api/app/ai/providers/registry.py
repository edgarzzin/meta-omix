from __future__ import annotations

import asyncio
import contextlib
from typing import TYPE_CHECKING, Literal

import structlog

from app.ai.providers.base import (
    EmbeddingRequest,
    EmbeddingResponse,
)
from app.ai.providers.local_embeddings import LocalEmbeddingsProvider
from app.ai.providers.ollama import OllamaProvider
from app.errors import ProviderError, ProviderUnavailableError

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

    from app.ai.providers.base import (
        ChatRequest,
        ChatResponse,
        Provider,
        ProviderHealth,
        SummarizeRequest,
    )

logger = structlog.get_logger("metaomix.provider.registry")

TaskKind = Literal["chat", "summarize", "embed"]


class ProviderRegistry:
    def __init__(self) -> None:
        self._providers: dict[str, Provider] = {}
        self._default_chat: str = "ollama"
        self._default_embed: str = "local"
        self._lock = asyncio.Lock()

    async def initialize(self) -> None:
        async with self._lock:
            if self._providers:
                return
            self._providers["ollama"] = OllamaProvider()
            self._providers["local"] = LocalEmbeddingsProvider()
            logger.info(
                "provider_registry_initialized",
                providers=list(self._providers),
                default_chat=self._default_chat,
                default_embed=self._default_embed,
            )

    async def shutdown(self) -> None:
        for p in self._providers.values():
            try:
                await p.close()
            except Exception as exc:
                logger.warning("provider_close_failed", provider=p.name, error=str(exc))
        self._providers.clear()

    def get(self, name: str) -> Provider:
        try:
            return self._providers[name]
        except KeyError as exc:
            raise ProviderError(
                f"Provider '{name}' is not registered. Available: {list(self._providers)}",
                code="provider_unknown",
            ) from exc

    def names(self) -> list[str]:
        return list(self._providers)

    async def register_byok_provider(
        self,
        *,
        domain: str,
        api_key: str,
        extra: dict | None = None,
    ) -> Provider:
        provider: Provider
        if domain == "ai.anthropic":
            from app.ai.providers.anthropic import AnthropicProvider

            provider = AnthropicProvider(api_key)
            key = "anthropic"
        elif domain == "ai.openai":
            from app.ai.providers.openai import OpenAIProvider

            provider = OpenAIProvider(api_key)
            key = "openai"
        elif domain == "ai.openai_compatible":
            from app.ai.providers.openai import OpenAIProvider

            base_url = (extra or {}).get("base_url", "https://api.openai.com/v1")
            provider = OpenAIProvider(api_key, base_url=base_url)
            key = (extra or {}).get("name", "openai_compatible")
        elif domain == "ai.groq":
            from app.ai.providers.openai import OpenAIProvider

            provider = OpenAIProvider(
                api_key,
                base_url="https://api.groq.com/openai/v1",
                default_model="llama-3.3-70b-versatile",
            )
            key = "groq"
        elif domain == "ai.mistral":
            from app.ai.providers.mistral import MistralProvider

            provider = MistralProvider(api_key)
            key = "mistral"
        elif domain == "ai.gemini":
            from app.ai.providers.gemini import GeminiProvider

            provider = GeminiProvider(api_key)
            key = "gemini"
        elif domain == "ai.cohere":
            from app.ai.providers.cohere import CohereProvider

            provider = CohereProvider(api_key)
            key = "cohere"
        elif domain == "ai.bedrock":
            from app.ai.providers.bedrock import BedrockProvider

            ex = extra or {}
            secret = ex.get("aws_secret_access_key") or api_key
            provider = BedrockProvider(
                aws_access_key_id=ex.get("aws_access_key_id", api_key),
                aws_secret_access_key=secret,
                region_name=ex.get("region_name", "us-east-1"),
                aws_session_token=ex.get("aws_session_token"),
                default_model=ex.get("default_model", "anthropic.claude-3-5-sonnet-20241022-v2:0"),
            )
            key = "bedrock"
        elif domain == "ai.azure_openai":
            from app.ai.providers.azure_openai import AzureOpenAIProvider

            ex = extra or {}
            provider = AzureOpenAIProvider(
                api_key,
                endpoint=ex.get("endpoint", ""),
                deployment_name=ex.get("deployment_name", ""),
                embed_deployment_name=ex.get("embed_deployment_name"),
                api_version=ex.get("api_version", "2024-08-01-preview"),
            )
            key = "azure_openai"
        else:
            raise ProviderError(
                f"BYOK domain '{domain}' is not yet supported in the registry.",
                code="provider_byok_unsupported",
            )

        old = self._providers.pop(key, None)
        if old is not None:
            with contextlib.suppress(Exception):
                await old.close()
        self._providers[key] = provider
        logger.info("byok_provider_registered", provider=key)
        return provider

    async def unregister(self, name: str) -> None:
        old = self._providers.pop(name, None)
        if old is not None:
            await old.close()

    async def health_all(self) -> list[ProviderHealth]:
        return await asyncio.gather(*(p.health_check() for p in self._providers.values()))

    async def chat_with_fallback(
        self,
        request: ChatRequest,
        *,
        preferred: str | None = None,
    ) -> ChatResponse:
        return await self._exec_with_fallback("chat", request, preferred=preferred)

    async def summarize_with_fallback(
        self,
        request: SummarizeRequest,
        *,
        preferred: str | None = None,
    ) -> ChatResponse:
        return await self._exec_with_fallback("summarize", request, preferred=preferred)

    async def embed_with_fallback(
        self,
        request: EmbeddingRequest,
        *,
        preferred: str | None = None,
        use_cache: bool = True,
    ) -> EmbeddingResponse:
        if not use_cache:
            return await self._exec_with_fallback("embed", request, preferred=preferred)

        from app.ai.embedding_cache import get_embedding_cache

        # We don't know the model up-front (depends on which provider answers),
        # so we use a logical key derived from the preferred provider name.
        cache = await get_embedding_cache()
        cache_model = preferred or "auto"
        cached, _stats = await cache.get_many(cache_model, request.inputs)
        misses_idx = [i for i, c in enumerate(cached) if c is None]
        if not misses_idx:
            dim = len(cached[0]) if cached and cached[0] is not None else 0
            return EmbeddingResponse(
                embeddings=[c or [] for c in cached],
                model=cache_model,
                provider="cache",
                dimension=dim,
                elapsed_ms=0,
            )

        miss_inputs = [request.inputs[i] for i in misses_idx]
        sub = EmbeddingRequest(inputs=miss_inputs, model=request.model)
        fresh = await self._exec_with_fallback("embed", sub, preferred=preferred)

        # Persist under both `cache_model` (the logical key) and the real
        # provider model name so future calls hit either way.
        await cache.set_many(cache_model, list(zip(miss_inputs, fresh.embeddings, strict=True)))
        if fresh.model and fresh.model != cache_model:
            await cache.set_many(fresh.model, list(zip(miss_inputs, fresh.embeddings, strict=True)))

        # Stitch results back together.
        merged: list[list[float]] = []
        miss_iter = iter(fresh.embeddings)
        for c in cached:
            if c is None:
                merged.append(next(miss_iter))
            else:
                merged.append(c)
        return EmbeddingResponse(
            embeddings=merged,
            model=fresh.model,
            provider=fresh.provider,
            dimension=fresh.dimension,
            elapsed_ms=fresh.elapsed_ms,
        )

    async def _exec_with_fallback(
        self,
        task: TaskKind,
        request,
        *,
        preferred: str | None,
    ):
        names = self._candidate_order(task, preferred)
        last_exc: Exception | None = None
        first_failure_reason: str | None = None
        first_failure_provider: str | None = None
        for idx, name in enumerate(names):
            provider = self._providers.get(name)
            if provider is None:
                continue
            try:
                if not await provider.supports(task):
                    continue
                method = getattr(provider, task)
                result = await method(request)
                if idx > 0 and hasattr(result, "fallback_used"):
                    result.fallback_used = True
                    result.fallback_reason = first_failure_reason
                    result.preferred_provider = preferred or first_failure_provider
                if hasattr(result, "preferred_provider") and not result.preferred_provider:
                    result.preferred_provider = preferred
                return result
            except (ProviderUnavailableError, ProviderError) as exc:
                logger.warning(
                    "provider_failed_falling_back",
                    provider=name,
                    task=task,
                    error=str(exc),
                )
                if first_failure_reason is None:
                    first_failure_reason = str(exc)
                    first_failure_provider = name
                last_exc = exc
                continue
        if last_exc:
            raise last_exc
        raise ProviderError(
            f"No provider available for task '{task}'.",
            code="no_provider_available",
        )

    def _candidate_order(self, task: TaskKind, preferred: str | None) -> list[str]:
        order: list[str] = []
        if preferred and preferred in self._providers:
            order.append(preferred)
        if task == "embed":
            for n in ("local", "ollama", "openai", "mistral", "cohere", "gemini", "azure_openai"):
                if n not in order and n in self._providers:
                    order.append(n)
        else:
            for n in (
                "ollama",
                "anthropic",
                "openai",
                "groq",
                "mistral",
                "gemini",
                "bedrock",
                "azure_openai",
                "cohere",
            ):
                if n not in order and n in self._providers:
                    order.append(n)
        return order


provider_registry = ProviderRegistry()


async def hydrate_byok_providers_from_db(session: AsyncSession) -> None:
    from app.settings_store.service import SettingsStore

    store = SettingsStore(session)
    for domain in (
        "ai.anthropic",
        "ai.openai",
        "ai.groq",
        "ai.openai_compatible",
        "ai.mistral",
        "ai.gemini",
        "ai.cohere",
        "ai.bedrock",
        "ai.azure_openai",
    ):
        try:
            value = await store.reveal(domain=domain)
        except Exception as exc:
            logger.warning("byok_hydrate_failed", domain=domain, error=str(exc))
            continue
        if value:
            try:
                await provider_registry.register_byok_provider(domain=domain, api_key=value)
            except ProviderError as exc:
                logger.warning("byok_register_failed", domain=domain, error=str(exc))
