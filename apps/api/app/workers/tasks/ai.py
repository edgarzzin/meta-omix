from __future__ import annotations

import asyncio
import contextlib
from datetime import UTC, datetime
from uuid import UUID

import structlog
from sqlalchemy import func, select

from app.workers.celery_app import celery_app

logger = structlog.get_logger("metaomix.tasks.ai")


@celery_app.task(name="app.workers.tasks.ai.embed_dataset")
def embed_dataset(dataset_id: str) -> dict:
    from app.ai.providers import EmbeddingRequest, provider_registry
    from app.db.session import SessionLocal
    from app.models.dataset import Dataset

    async def _run() -> int:
        async with SessionLocal() as session:
            await provider_registry.initialize()
            ds = (
                (await session.execute(select(Dataset).where(Dataset.id == UUID(dataset_id))))
                .scalars()
                .first()
            )
            if ds is None:
                return 0
            text = f"{ds.title}\n\n{ds.summary or ''}\n\nDisease: {ds.disease or 'unknown'}"
            emb = await provider_registry.embed_with_fallback(
                EmbeddingRequest(inputs=[text]),
                preferred="local",
            )
            ds.embedding = emb.embeddings[0]
            ds.embedding_model = emb.model
            ds.embedding_provider = emb.provider
            ds.embedded_at = datetime.now(UTC)
            await session.commit()
            return emb.dimension

    from app.workers.runner import run_async

    return {"dataset_id": dataset_id, "dimension": run_async(_run)}


@celery_app.task(name="app.workers.tasks.ai.embed_all", bind=True)
def embed_all(self, batch_size: int = 100, *, force: bool = False) -> dict:
    from sqlalchemy import or_

    from app.ai.embedding_cache import text_hash
    from app.ai.providers import EmbeddingRequest, provider_registry
    from app.db.session import SessionLocal
    from app.models.dataset import Dataset

    def _embedding_text(d: Dataset) -> str:
        return f"{d.title}\n\n{d.summary or ''}\n\nDisease: {d.disease or 'unknown'}"

    async def _run() -> int:
        async with SessionLocal() as session:
            await provider_registry.initialize()

            condition = (
                Dataset.embedding.is_(None)
                if force
                else or_(
                    Dataset.embedding.is_(None),
                    Dataset.embedding_text_hash.is_(None),
                )
            )

            done = 0
            skipped = 0
            while True:
                stmt = (
                    select(Dataset)
                    .where(condition)
                    .order_by(Dataset.created_at)
                    .limit(batch_size)
                )
                chunk = list((await session.execute(stmt)).scalars().all())
                if not chunk:
                    break

                # Filter out items whose text hash hasn't changed
                # (BE-AI-011 incremental re-embedding).
                pending: list[tuple[Dataset, str, str]] = []
                for d in chunk:
                    text = _embedding_text(d)
                    h = text_hash(text)
                    if not force and d.embedding is not None and d.embedding_text_hash == h:
                        skipped += 1
                        continue
                    pending.append((d, text, h))
                if not pending:
                    # Fill the hash for already-embedded rows so the next pass
                    # converges (avoids infinite loop).
                    for d in chunk:
                        if d.embedding is not None and d.embedding_text_hash is None:
                            d.embedding_text_hash = text_hash(_embedding_text(d))
                    await session.commit()
                    continue

                texts = [t for _, t, _ in pending]
                emb = await provider_registry.embed_with_fallback(
                    EmbeddingRequest(inputs=texts),
                    preferred="local",
                )
                now = datetime.now(UTC)
                for (ds, _text, h), vec in zip(pending, emb.embeddings, strict=True):
                    ds.embedding = vec
                    ds.embedding_model = emb.model
                    ds.embedding_provider = emb.provider
                    ds.embedded_at = now
                    ds.embedding_text_hash = h
                # Set hash on the rows we kept-as-is so they don't requeue.
                for d in chunk:
                    if d.embedding is not None and d.embedding_text_hash is None:
                        d.embedding_text_hash = text_hash(_embedding_text(d))
                await session.commit()
                done += len(pending)
                with contextlib.suppress(Exception):
                    self.update_state(
                        state="PROGRESS",
                        meta={
                            "progress": min(1.0, done / max(done + skipped, 1)),
                            "message": f"Embedded {done} (skipped {skipped} unchanged)",
                            "done": done,
                            "skipped": skipped,
                        },
                    )
            return done

    from app.workers.runner import run_async

    return {"embedded": run_async(_run)}


@celery_app.task(name="app.workers.tasks.ai.embed_paper")
def embed_paper(paper_id: str) -> dict:
    from app.ai.providers import EmbeddingRequest, provider_registry
    from app.db.session import SessionLocal
    from app.models.paper import Paper

    async def _run() -> int:
        async with SessionLocal() as session:
            await provider_registry.initialize()
            paper = (
                (await session.execute(select(Paper).where(Paper.id == UUID(paper_id))))
                .scalars()
                .first()
            )
            if paper is None:
                return 0
            text = _paper_embedding_text(paper)
            emb = await provider_registry.embed_with_fallback(
                EmbeddingRequest(inputs=[text]),
                preferred="local",
            )
            paper.embedding = emb.embeddings[0]
            await session.commit()
            return emb.dimension

    from app.workers.runner import run_async

    return {"paper_id": paper_id, "dimension": run_async(_run)}


@celery_app.task(name="app.workers.tasks.ai.embed_papers_all", bind=True)
def embed_papers_all(self, batch_size: int = 100, *, force: bool = False) -> dict:
    from sqlalchemy import or_

    from app.ai.embedding_cache import text_hash
    from app.ai.providers import EmbeddingRequest, provider_registry
    from app.db.session import SessionLocal
    from app.models.paper import Paper

    async def _run() -> int:
        async with SessionLocal() as session:
            await provider_registry.initialize()
            condition = (
                Paper.embedding.is_(None)
                if force
                else or_(
                    Paper.embedding.is_(None),
                    Paper.embedding_text_hash.is_(None),
                )
            )
            done = 0
            skipped = 0
            while True:
                stmt = (
                    select(Paper)
                    .where(condition)
                    .order_by(Paper.created_at)
                    .limit(batch_size)
                )
                chunk = list((await session.execute(stmt)).scalars().all())
                if not chunk:
                    break
                pending: list[tuple[Paper, str, str]] = []
                for p in chunk:
                    text = _paper_embedding_text(p)
                    h = text_hash(text)
                    if not force and p.embedding is not None and p.embedding_text_hash == h:
                        skipped += 1
                        continue
                    pending.append((p, text, h))
                if not pending:
                    for p in chunk:
                        if p.embedding is not None and p.embedding_text_hash is None:
                            p.embedding_text_hash = text_hash(_paper_embedding_text(p))
                    await session.commit()
                    continue
                texts = [t for _, t, _ in pending]
                emb = await provider_registry.embed_with_fallback(
                    EmbeddingRequest(inputs=texts),
                    preferred="local",
                )
                for (paper, _text, h), vec in zip(pending, emb.embeddings, strict=True):
                    paper.embedding = vec
                    paper.embedding_text_hash = h
                for p in chunk:
                    if p.embedding is not None and p.embedding_text_hash is None:
                        p.embedding_text_hash = text_hash(_paper_embedding_text(p))
                await session.commit()
                done += len(pending)
                with contextlib.suppress(Exception):
                    self.update_state(
                        state="PROGRESS",
                        meta={
                            "progress": min(1.0, done / max(done + skipped, 1)),
                            "message": f"Embedded papers {done} (skipped {skipped})",
                            "done": done,
                            "skipped": skipped,
                        },
                    )
            return done

    from app.workers.runner import run_async

    return {"papers_embedded": run_async(_run)}


def _paper_embedding_text(paper) -> str:
    pieces = [paper.title or ""]
    if paper.abstract:
        pieces.append(paper.abstract)
    if paper.mesh_terms:
        pieces.append("MeSH: " + ", ".join(paper.mesh_terms[:20]))
    return "\n\n".join(p for p in pieces if p).strip()


@celery_app.task(name="app.workers.tasks.ai.pull_ollama_model", bind=True, max_retries=2)
def pull_ollama_model(self, model: str) -> dict:
    from app.ai.providers import provider_registry
    from app.ai.providers.ollama import OllamaProvider

    async def _run() -> int:
        await provider_registry.initialize()
        p = provider_registry.get("ollama")
        if not isinstance(p, OllamaProvider):
            return 0
        last_progress = 0.0
        async for raw in p.pull_model_stream(model):
            try:
                import json

                obj = json.loads(raw)
            except Exception:
                continue
            total = obj.get("total")
            completed = obj.get("completed")
            status_msg = obj.get("status", "")
            if total and completed:
                last_progress = max(last_progress, min(1.0, completed / total))
            with contextlib.suppress(Exception):
                self.update_state(
                    state="PROGRESS",
                    meta={
                        "progress": last_progress,
                        "message": status_msg or "pulling",
                        "model": model,
                    },
                )
            if status_msg == "success":
                return 1
        return 1

    from app.workers.runner import run_async

    try:
        run_async(_run)
    except Exception as exc:
        logger.exception("pull_ollama_model_failed", model=model, error=str(exc))
        raise self.retry(exc=exc, countdown=120) from exc
    return {"model": model, "status": "pulled"}
