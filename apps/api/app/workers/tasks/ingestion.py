from __future__ import annotations

import contextlib

import structlog

from app.workers.celery_app import celery_app
from app.workers.runner import run_async

logger = structlog.get_logger("metaomix.tasks.ingestion")


@celery_app.task(
    name="app.workers.tasks.ingestion.ingest_geo_term",
    bind=True,
    max_retries=3,
)
def ingest_geo_term(self, term: str, max_results: int = 100) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            records = await svc.ingest_geo_term(term, max_results=max_results)
            return len(records)

    try:
        count = run_async(_run)
    except Exception as exc:
        logger.exception("ingest_geo_term_failed", term=term, error=str(exc))
        raise self.retry(exc=exc, countdown=60) from exc
    return {"term": term, "ingested": count, "max_results": max_results}


@celery_app.task(
    name="app.workers.tasks.ingestion.ingest_sra_term",
    bind=True,
    max_retries=3,
)
def ingest_sra_term(self, term: str, max_results: int = 100) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            records = await svc.ingest_sra_term(term, max_results=max_results)
            return len(records)

    try:
        count = run_async(_run)
    except Exception as exc:
        logger.exception("ingest_sra_term_failed", term=term, error=str(exc))
        raise self.retry(exc=exc, countdown=60) from exc
    return {"term": term, "ingested": count, "source": "SRA"}


@celery_app.task(
    name="app.workers.tasks.ingestion.ingest_zenodo_term",
    bind=True,
    max_retries=3,
)
def ingest_zenodo_term(self, term: str, max_results: int = 100) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            records = await svc.ingest_zenodo_term(term, max_results=max_results)
            return len(records)

    try:
        count = run_async(_run)
    except Exception as exc:
        logger.exception("ingest_zenodo_term_failed", term=term, error=str(exc))
        raise self.retry(exc=exc, countdown=60) from exc
    return {"term": term, "ingested": count, "source": "Zenodo"}


@celery_app.task(
    name="app.workers.tasks.ingestion.ingest_ena_term",
    bind=True,
    max_retries=3,
)
def ingest_ena_term(self, term: str, max_results: int = 50) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            records = await svc.ingest_ena_term(term, max_results=max_results)
            return len(records)

    try:
        count = run_async(_run)
    except Exception as exc:
        logger.exception("ingest_ena_term_failed", term=term, error=str(exc))
        raise self.retry(exc=exc, countdown=60) from exc
    return {"term": term, "ingested": count, "source": "ENA"}


@celery_app.task(
    name="app.workers.tasks.ingestion.ingest_expression_atlas_term",
    bind=True,
    max_retries=3,
)
def ingest_expression_atlas_term(self, term: str, max_results: int = 50) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            records = await svc.ingest_expression_atlas_term(term, max_results=max_results)
            return len(records)

    try:
        count = run_async(_run)
    except Exception as exc:
        logger.exception(
            "ingest_expression_atlas_term_failed", term=term, error=str(exc)
        )
        raise self.retry(exc=exc, countdown=60) from exc
    return {"term": term, "ingested": count, "source": "ExpressionAtlas"}


@celery_app.task(
    name="app.workers.tasks.ingestion.ingest_hca_term",
    bind=True,
    max_retries=3,
)
def ingest_hca_term(self, term: str, max_results: int = 25) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            records = await svc.ingest_hca_term(term, max_results=max_results)
            return len(records)

    try:
        count = run_async(_run)
    except Exception as exc:
        logger.exception("ingest_hca_term_failed", term=term, error=str(exc))
        raise self.retry(exc=exc, countdown=60) from exc
    return {"term": term, "ingested": count, "source": "HCA"}


@celery_app.task(
    name="app.workers.tasks.ingestion.refresh_stale_datasets",
    bind=True,
    max_retries=2,
)
def refresh_stale_datasets(self, older_than_hours: int = 24, limit: int = 200) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> int:
        async with SessionLocal() as session:
            svc = IngestionService(session)
            return await svc.refresh_existing_datasets(
                older_than_hours=older_than_hours, limit=limit
            )

    try:
        refreshed = run_async(_run)
    except Exception as exc:
        logger.exception("refresh_stale_datasets_failed", error=str(exc))
        raise self.retry(exc=exc, countdown=120) from exc
    return {"refreshed": refreshed, "older_than_hours": older_than_hours, "limit": limit}


@celery_app.task(
    name="app.workers.tasks.ingestion.ingest_geo_batch",
    bind=True,
    max_retries=2,
)
def ingest_geo_batch(self, terms: list[str], max_results_per_term: int = 100) -> dict:
    from app.db.session import SessionLocal
    from app.services.ingestion.service import IngestionService

    async def _run() -> dict:
        ingested_total = 0
        per_term: dict[str, int] = {}
        async with SessionLocal() as session:
            svc = IngestionService(session)
            for idx, term in enumerate(terms, start=1):
                try:
                    records = await svc.ingest_geo_term(term, max_results=max_results_per_term)
                    per_term[term] = len(records)
                    ingested_total += len(records)
                except Exception as exc:
                    logger.exception("ingest_term_failed", term=term, error=str(exc))
                    per_term[term] = -1
                with contextlib.suppress(Exception):
                    self.update_state(
                        state="PROGRESS",
                        meta={
                            "progress": idx / max(len(terms), 1),
                            "message": f"Ingested {idx}/{len(terms)} terms",
                            "current_term": term,
                            "ingested_total": ingested_total,
                        },
                    )
        return {"ingested_total": ingested_total, "per_term": per_term}

    try:
        return run_async(_run)
    except Exception as exc:
        logger.exception("ingest_batch_failed", error=str(exc))
        raise self.retry(exc=exc, countdown=60) from exc
