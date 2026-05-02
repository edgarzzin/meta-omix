from __future__ import annotations

import asyncio
import time
from datetime import UTC, datetime
from typing import Literal

import structlog

from app.ai.providers.base import (
    ChatRequest,
    ChatResponse,
    EmbeddingRequest,
    EmbeddingResponse,
    ProviderHealth,
    SummarizeRequest,
)
from app.config import settings
from app.errors import ProviderError

logger = structlog.get_logger("metaomix.provider.local_embeddings")


class LocalEmbeddingsProvider:
    name = "local"
    is_local = True

    def __init__(
        self,
        *,
        model_name: str | None = None,
        device: str | None = None,
    ) -> None:
        self.model_name = model_name or settings.embeddings_model
        self.device = device or settings.embeddings_device
        self._model = None
        self._lock = asyncio.Lock()

    async def _ensure_loaded(self) -> None:
        if self._model is not None:
            return
        async with self._lock:
            if self._model is not None:
                return
            self._model = await asyncio.to_thread(self._load_model)

    def _load_model(self):
        try:
            from sentence_transformers import SentenceTransformer
        except ImportError as exc:
            raise ProviderError(
                "sentence-transformers not installed. Install with: uv sync --extra ai-extra",
                code="missing_dependency",
            ) from exc
        logger.info("loading_embeddings_model", model=self.model_name, device=self.device)
        return SentenceTransformer(
            self.model_name, device=self.device, cache_folder=str(settings.hf_home)
        )

    async def close(self) -> None:
        self._model = None

    async def health_check(self) -> ProviderHealth:
        try:
            await self._ensure_loaded()
        except Exception as exc:
            return ProviderHealth(
                name=self.name,
                healthy=False,
                detail=str(exc),
                checked_at=datetime.now(UTC),
            )
        return ProviderHealth(name=self.name, healthy=True, checked_at=datetime.now(UTC))

    async def supports(self, task: Literal["chat", "summarize", "embed"]) -> bool:
        return task == "embed"

    async def chat(self, request: ChatRequest) -> ChatResponse:
        raise ProviderError(
            "Local embeddings provider does not support chat.",
            code="provider_does_not_support",
        )

    async def summarize(self, request: SummarizeRequest) -> ChatResponse:
        raise ProviderError(
            "Local embeddings provider does not support summarization.",
            code="provider_does_not_support",
        )

    async def embed(self, request: EmbeddingRequest) -> EmbeddingResponse:
        await self._ensure_loaded()
        start = time.perf_counter()

        def _encode(texts: list[str]) -> list[list[float]]:
            assert self._model is not None
            vecs = self._model.encode(
                texts,
                batch_size=settings.embeddings_batch_size,
                show_progress_bar=False,
                convert_to_numpy=True,
                normalize_embeddings=True,
            )
            return [v.tolist() for v in vecs]

        embeddings = await asyncio.to_thread(_encode, request.inputs)
        dim = len(embeddings[0]) if embeddings else 0
        return EmbeddingResponse(
            embeddings=embeddings,
            model=self.model_name,
            provider=self.name,
            dimension=dim,
            elapsed_ms=int((time.perf_counter() - start) * 1000),
        )
