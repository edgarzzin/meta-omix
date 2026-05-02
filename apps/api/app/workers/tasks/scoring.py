from __future__ import annotations

import asyncio
import contextlib
from uuid import UUID

import structlog
from sqlalchemy import func, select

from app.workers.celery_app import celery_app

logger = structlog.get_logger("metaomix.tasks.scoring")


@celery_app.task(name="app.workers.tasks.scoring.score_dataset")
def score_dataset(dataset_id: str) -> dict:
    from app.db.session import SessionLocal
    from app.services.scoring.service import ScoringService

    async def _run() -> float:
        async with SessionLocal() as session:
            svc = ScoringService(session)
            result = await svc.score_by_id(UUID(dataset_id))
            await session.commit()
            return result.final_score

    from app.workers.runner import run_async

    return {"dataset_id": dataset_id, "final_score": run_async(_run)}


@celery_app.task(name="app.workers.tasks.scoring.rescore_all", bind=True)
def rescore_all(self, batch_size: int = 100) -> dict:
    from app.db.session import SessionLocal
    from app.models.dataset import Dataset
    from app.services.scoring.service import ScoringService

    async def _run() -> int:
        async with SessionLocal() as session:
            total = (
                await session.execute(select(func.count()).select_from(Dataset))
            ).scalar_one() or 0
            if total == 0:
                return 0
            svc = ScoringService(session)
            done = 0
            offset = 0
            while True:
                stmt = select(Dataset).order_by(Dataset.created_at).offset(offset).limit(batch_size)
                chunk = list((await session.execute(stmt)).scalars().all())
                if not chunk:
                    break
                for ds in chunk:
                    await svc.score_dataset(ds)
                    done += 1
                    if done % 10 == 0:
                        with contextlib.suppress(Exception):
                            self.update_state(
                                state="PROGRESS",
                                meta={
                                    "progress": done / max(total, 1),
                                    "message": f"Scored {done}/{total}",
                                    "done": done,
                                    "total": int(total),
                                },
                            )
                await session.commit()
                offset += batch_size
            return done

    from app.workers.runner import run_async

    return {"rescored": run_async(_run)}
