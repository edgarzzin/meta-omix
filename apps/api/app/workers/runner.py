from __future__ import annotations

import asyncio
from typing import TYPE_CHECKING, TypeVar

if TYPE_CHECKING:
    from collections.abc import Awaitable, Callable

T = TypeVar("T")


def _dispose_module_engine() -> None:
    """Force-close the module-level async engine before/after `asyncio.run`.

    `app.db.session.db_engine` is created at import time and its connection
    pool binds to whatever event loop is current at first use. Celery's
    prefork worker reuses the same Python process across tasks but each
    `asyncio.run(...)` opens a *new* event loop; if the engine has any
    connections still bound to a previous loop's selector, asyncpg raises
    `Future ... attached to a different loop`.

    Disposing the sync wrapper (its async pool will be lazily recreated on
    next use, against the new loop) is the canonical fix recommended by
    SQLAlchemy for this exact prefork/asyncio combination.
    """
    try:
        from sqlalchemy.ext.asyncio import AsyncEngine

        from app.db import session as db_module

        engine = getattr(db_module, "db_engine", None)
        if engine is None:
            return
        sync_engine = engine.sync_engine if isinstance(engine, AsyncEngine) else engine
        sync_engine.dispose(close=False)
    except Exception:
        # Best-effort — never fail a task because we couldn't dispose.
        return


async def _shutdown_provider_registry_quietly() -> None:
    """Close any provider httpx clients before the event loop tears down."""
    try:
        from app.ai.providers.registry import provider_registry

        await provider_registry.shutdown()
    except Exception:
        return


def run_async[T](coro_factory: Callable[..., Awaitable[T]], *args, **kwargs) -> T:
    _dispose_module_engine()

    async def _outer() -> T:
        try:
            return await coro_factory(*args, **kwargs)
        finally:
            await _shutdown_provider_registry_quietly()

    try:
        return asyncio.run(_outer())
    finally:
        _dispose_module_engine()


def run_with_session[T](coro_factory: Callable[..., Awaitable[T]], *args, **kwargs) -> T:
    async def _wrapper() -> T:
        from app.db.session import SessionLocal

        try:
            async with SessionLocal() as session:
                return await coro_factory(session, *args, **kwargs)
        finally:
            await _shutdown_provider_registry_quietly()

    _dispose_module_engine()
    try:
        return asyncio.run(_wrapper())
    finally:
        _dispose_module_engine()
