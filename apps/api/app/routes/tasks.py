from __future__ import annotations

from typing import Any, Literal

from celery.result import AsyncResult
from fastapi import APIRouter

from app.schemas.common import ApiModel
from app.workers.celery_app import celery_app

router = APIRouter(prefix="/tasks", tags=["tasks"])

TaskState = Literal[
    "PENDING", "QUEUED", "STARTED", "PROGRESS", "SUCCESS", "FAILURE", "REVOKED", "RETRY"
]


class TaskStatusOut(ApiModel):
    task_id: str
    state: TaskState
    ready: bool
    successful: bool | None = None
    progress: float | None = None
    message: str | None = None
    result: Any | None = None
    error: str | None = None


@router.get("/{task_id}", response_model=TaskStatusOut)
async def get_task(task_id: str) -> TaskStatusOut:
    res = AsyncResult(task_id, app=celery_app)
    state = res.state
    info = res.info if isinstance(res.info, dict) else None

    progress = None
    message = None
    result = None
    error = None

    if state == "PROGRESS" and info:
        progress = float(info.get("progress", 0.0))
        message = info.get("message")
    elif state == "SUCCESS":
        progress = 1.0
        result = res.result
    elif state == "FAILURE":
        error = str(res.info) if res.info else "task failed"

    normalized: TaskState = "PENDING"
    if state in ("PENDING", "STARTED", "PROGRESS", "SUCCESS", "FAILURE", "REVOKED", "RETRY"):
        normalized = state  # type: ignore[assignment]
    if state == "PENDING" and not res.ready():
        normalized = "QUEUED"

    return TaskStatusOut(
        task_id=task_id,
        state=normalized,
        ready=res.ready(),
        successful=res.successful() if res.ready() else None,
        progress=progress,
        message=message,
        result=result,
        error=error,
    )
