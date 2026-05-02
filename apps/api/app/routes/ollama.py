from __future__ import annotations

import json
from typing import TYPE_CHECKING, Literal

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.ai.providers import provider_registry
from app.ai.providers.ollama import OllamaProvider
from app.errors import ProviderError
from app.schemas.common import ApiModel

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

router = APIRouter(prefix="/ollama", tags=["ollama"])

ModelTier = Literal["minimum", "balanced", "advanced", "flagship", "embedding"]


class RecommendedModel(ApiModel):
    name: str
    tier: ModelTier
    label: str
    description: str
    size_gb: float
    ram_gb_min: int
    ram_gb_recommended: int
    capabilities: list[str]
    is_default: bool = False


RECOMMENDED_MODELS: list[RecommendedModel] = [
    RecommendedModel(
        name="llama3.2:3b",
        tier="minimum",
        label="Llama 3.2 (3B)",
        description="Smallest viable model. Good for short summaries on low-RAM machines.",
        size_gb=2.0,
        ram_gb_min=4,
        ram_gb_recommended=6,
        capabilities=["summarize", "classify"],
    ),
    RecommendedModel(
        name="qwen2.5:3b",
        tier="minimum",
        label="Qwen 2.5 (3B)",
        description="Compact, strong reasoning for its size.",
        size_gb=2.0,
        ram_gb_min=4,
        ram_gb_recommended=6,
        capabilities=["summarize", "classify"],
    ),
    RecommendedModel(
        name="qwen2.5:7b",
        tier="balanced",
        label="Qwen 2.5 (7B)",
        description="Recommended default. Best balance of quality and resource usage for the platform.",
        size_gb=4.7,
        ram_gb_min=8,
        ram_gb_recommended=12,
        capabilities=["summarize", "classify", "report"],
        is_default=True,
    ),
    RecommendedModel(
        name="llama3.1:8b",
        tier="balanced",
        label="Llama 3.1 (8B)",
        description="Strong general-purpose model from Meta.",
        size_gb=4.7,
        ram_gb_min=8,
        ram_gb_recommended=12,
        capabilities=["summarize", "classify", "report"],
    ),
    RecommendedModel(
        name="qwen2.5:14b",
        tier="advanced",
        label="Qwen 2.5 (14B)",
        description="Stronger reasoning. Better for biomedical reports.",
        size_gb=9.0,
        ram_gb_min=16,
        ram_gb_recommended=20,
        capabilities=["summarize", "classify", "report", "reasoning"],
    ),
    RecommendedModel(
        name="mistral-small:24b",
        tier="advanced",
        label="Mistral Small (24B)",
        description="High-quality reasoning at moderate cost.",
        size_gb=14.0,
        ram_gb_min=20,
        ram_gb_recommended=24,
        capabilities=["summarize", "classify", "report", "reasoning"],
    ),
    RecommendedModel(
        name="qwen2.5:32b",
        tier="flagship",
        label="Qwen 2.5 (32B)",
        description="Top-tier reasoning. Requires substantial RAM or a GPU.",
        size_gb=20.0,
        ram_gb_min=32,
        ram_gb_recommended=40,
        capabilities=["summarize", "classify", "report", "reasoning", "long-context"],
    ),
    RecommendedModel(
        name="llama3.3:70b",
        tier="flagship",
        label="Llama 3.3 (70B)",
        description="Workstation-grade. Best local quality available.",
        size_gb=40.0,
        ram_gb_min=48,
        ram_gb_recommended=64,
        capabilities=["summarize", "classify", "report", "reasoning", "long-context"],
    ),
    RecommendedModel(
        name="nomic-embed-text",
        tier="embedding",
        label="Nomic Embed Text",
        description="Local text embeddings, optional alternative to PubMedBERT.",
        size_gb=0.3,
        ram_gb_min=2,
        ram_gb_recommended=4,
        capabilities=["embed"],
    ),
    RecommendedModel(
        name="mxbai-embed-large",
        tier="embedding",
        label="MxBai Embed Large",
        description="High-quality embeddings.",
        size_gb=0.7,
        ram_gb_min=4,
        ram_gb_recommended=6,
        capabilities=["embed"],
    ),
]


class PullRequest(BaseModel):
    name: str = Field(min_length=1, max_length=128)


class DeleteRequest(BaseModel):
    name: str = Field(min_length=1, max_length=128)


def _ollama() -> OllamaProvider:
    p = provider_registry.get("ollama")
    if not isinstance(p, OllamaProvider):
        raise ProviderError("Ollama provider not available.", code="ollama_unavailable")
    return p


@router.get("/registry/recommended", response_model=list[RecommendedModel])
async def recommended() -> list[RecommendedModel]:
    return RECOMMENDED_MODELS


@router.get("/models")
async def list_models() -> dict:
    return {"models": await _ollama().list_models()}


@router.get("/models/{name:path}")
async def show_model(name: str) -> dict:
    return await _ollama().show_model(name)


@router.post("/models/pull/stream")
async def pull_model_stream(payload: PullRequest) -> StreamingResponse:
    ollama = _ollama()

    async def generator() -> AsyncIterator[bytes]:
        last_total: int | None = None
        total_layers = 0
        try:
            async for raw in ollama.pull_model_stream(payload.name):
                try:
                    obj = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                status_msg = obj.get("status", "")
                total = obj.get("total")
                completed = obj.get("completed")
                progress: float | None = None
                if total and completed and total > 0:
                    progress = min(1.0, max(0.0, completed / total))
                    last_total = int(total)
                if status_msg.startswith("pulling "):
                    total_layers += 1
                if status_msg == "success":
                    progress = 1.0
                event = {
                    "model": payload.name,
                    "status": status_msg,
                    "progress": progress,
                    "total_bytes": total,
                    "completed_bytes": completed,
                    "last_total": last_total,
                }
                yield f"data: {json.dumps(event)}\n\n".encode()
                if status_msg == "success":
                    yield b"event: complete\ndata: {}\n\n"
                    break
        except Exception as exc:
            err = json.dumps({"error": str(exc)})
            yield f"event: error\ndata: {err}\n\n".encode()

    return StreamingResponse(
        generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@router.post("/models/pull", status_code=status.HTTP_202_ACCEPTED)
async def pull_model_async(payload: PullRequest) -> dict:
    from app.workers.tasks.ai import pull_ollama_model

    task = pull_ollama_model.delay(payload.name)
    return {"task_id": task.id, "status": "queued", "model": payload.name}


@router.post("/models/delete", status_code=200)
async def delete_model(payload: DeleteRequest) -> dict:
    if not payload.name:
        raise HTTPException(status_code=400, detail="model name required")
    await _ollama().delete_model(payload.name)
    return {"deleted": payload.name}
