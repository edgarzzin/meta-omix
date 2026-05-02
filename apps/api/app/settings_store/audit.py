"""Audit-log helpers for BYOK secret events.

Single entry point: `record_secret_event(...)`. Encapsulates the structlog
emission AND the `audit_logs` insert so callers do not need to import
`AuditLog` directly. Failures are swallowed (audit must never break a
user-facing flow) but logged at WARN.
"""

from __future__ import annotations

from typing import TYPE_CHECKING, Literal

import structlog

from app.models.audit import AuditLog

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

logger = structlog.get_logger("metaomix.audit")

SecretAction = Literal[
    "created",
    "updated",
    "rotated",
    "deleted",
    "tested",
    "fallback_used",
    "used",
    "exported",
    "imported",
]


async def record_secret_event(
    session: AsyncSession,
    *,
    action: SecretAction,
    domain: str,
    secret_id: str | None = None,
    success: bool = True,
    message: str | None = None,
    payload: dict | None = None,
) -> AuditLog:
    entry = AuditLog(
        event=f"secret.{action}",
        actor="user",
        target_type="user_secret",
        target_id=secret_id,
        payload=(payload or {}) | {"domain": domain},
        success=success,
        message=message,
    )
    session.add(entry)
    try:
        await session.flush()
    except Exception as exc:  # noqa: BLE001
        logger.warning("audit_secret_event_flush_failed", action=action, error=str(exc))
    logger.info(
        "secret_event",
        action=action,
        domain=domain,
        secret_id=secret_id,
        success=success,
    )
    return entry
