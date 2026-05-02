from fastapi import APIRouter

from app.routes import (
    collections,
    datasets,
    events,
    health,
    notebooks,
    ollama,
    operations,
    pipelines,
    reports,
    search,
    settings_api,
    sources,
    system,
    tasks,
)

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(system.router)
api_router.include_router(tasks.router)
api_router.include_router(datasets.router)
api_router.include_router(search.router)
api_router.include_router(reports.router)
api_router.include_router(collections.router)
api_router.include_router(notebooks.router)
api_router.include_router(settings_api.router)
api_router.include_router(ollama.router)
api_router.include_router(sources.router)
api_router.include_router(events.router)
api_router.include_router(operations.router)
api_router.include_router(pipelines.router)

__all__ = ["api_router"]
