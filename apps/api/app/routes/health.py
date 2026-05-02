from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from fastapi import APIRouter, Depends
from sqlalchemy import text

from app import __version__
from app.ai.providers import provider_registry
from app.config import settings
from app.db.session import get_session

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

router = APIRouter(prefix="/health", tags=["health"])


@router.get("")
async def health() -> dict:
    return {
        "status": "ok",
        "service": "metaomix-api",
        "version": __version__,
        "env": settings.env,
        "now": datetime.now(UTC).isoformat(),
    }


@router.get("/ready")
async def ready(session: AsyncSession = Depends(get_session)) -> dict:
    db_ok = False
    try:
        await session.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False
    return {"status": "ok" if db_ok else "degraded", "db": db_ok}


@router.get("/providers")
async def providers_health() -> dict:
    health_results = await provider_registry.health_all()
    return {
        "providers": [
            {
                "name": h.name,
                "healthy": h.healthy,
                "detail": h.detail,
                "checked_at": h.checked_at.isoformat() if h.checked_at else None,
            }
            for h in health_results
        ]
    }
