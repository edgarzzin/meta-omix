from __future__ import annotations

import structlog
from sqlalchemy import select

from app.workers.celery_app import celery_app
from app.workers.runner import run_with_session

logger = structlog.get_logger("metaomix.tasks.maintenance")


@celery_app.task(name="app.workers.tasks.maintenance.refresh_citations")
def refresh_citations(batch_size: int = 200) -> dict:
    from app.models.paper import Paper
    from app.services.ingestion.icite import ICiteClient

    async def _run(session) -> int:
        icite = ICiteClient()
        try:
            offset = 0
            total = 0
            while True:
                stmt = (
                    select(Paper)
                    .order_by(Paper.fetched_at.asc().nulls_first())
                    .offset(offset)
                    .limit(batch_size)
                )
                chunk = list((await session.execute(stmt)).scalars().all())
                if not chunk:
                    break
                pmids = [p.pmid for p in chunk]
                cite_map = await icite.fetch(pmids)
                for paper in chunk:
                    cite = cite_map.get(paper.pmid)
                    if cite:
                        paper.citations_count = cite.citations_count
                        paper.relative_citation_ratio = cite.relative_citation_ratio
                await session.commit()
                total += len(chunk)
                offset += batch_size
            return total
        finally:
            await icite.close()

    return {"papers_updated": run_with_session(_run)}


@celery_app.task(name="app.workers.tasks.maintenance.rescore_all")
def rescore_all_task() -> dict:
    from app.services.scoring.service import ScoringService

    async def _run(session) -> int:
        svc = ScoringService(session)
        return await svc.rescore_all()

    return {"rescored": run_with_session(_run)}


@celery_app.task(name="app.workers.tasks.maintenance.backup_postgres", bind=True, max_retries=2)
def backup_postgres_task(self, retention_days: int = 30) -> dict:
    from app.scripts.backup_postgres import run_backup

    try:
        return run_backup(retention_days=retention_days)
    except Exception as exc:
        logger.exception("backup_postgres_failed", error=str(exc))
        raise self.retry(exc=exc, countdown=600) from exc
