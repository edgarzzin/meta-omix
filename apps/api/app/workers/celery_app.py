from __future__ import annotations

from celery import Celery
from celery.signals import worker_ready

from app.config import settings
from app.logging import configure_logging

celery_app = Celery(
    "metaomix",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=[
        "app.workers.tasks.ingestion",
        "app.workers.tasks.scoring",
        "app.workers.tasks.ai",
        "app.workers.tasks.maintenance",
    ],
)

celery_app.conf.update(
    task_default_queue="default",
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_time_limit=60 * 60,
    task_soft_time_limit=55 * 60,
    broker_connection_retry_on_startup=True,
    result_expires=60 * 60 * 24 * 7,
    timezone="UTC",
    enable_utc=True,
    task_routes={
        "app.workers.tasks.ingestion.*": {"queue": "ingestion"},
        "app.workers.tasks.scoring.*": {"queue": "ai-cpu"},
        "app.workers.tasks.ai.*": {"queue": "ai-cpu"},
        "app.workers.tasks.maintenance.*": {"queue": "maintenance"},
    },
    beat_scheduler="redbeat.RedBeatScheduler",
    redbeat_redis_url=settings.celery_broker_url,
    beat_schedule={
        "refresh-citations-nightly": {
            "task": "app.workers.tasks.maintenance.refresh_citations",
            "schedule": 60 * 60 * 6,
        },
        "rescore-all-weekly": {
            "task": "app.workers.tasks.maintenance.rescore_all",
            "schedule": 60 * 60 * 24,
        },
        "refresh-stale-datasets-nightly": {
            "task": "app.workers.tasks.ingestion.refresh_stale_datasets",
            "schedule": 60 * 60 * 24,
            "kwargs": {"older_than_hours": 24, "limit": 500},
        },
        "backup-postgres-nightly": {
            "task": "app.workers.tasks.maintenance.backup_postgres",
            "schedule": 60 * 60 * 24,
            "kwargs": {"retention_days": 30},
        },
    },
)


@worker_ready.connect
def _on_ready(**_kwargs: object) -> None:
    configure_logging()


__all__ = ["celery_app"]
