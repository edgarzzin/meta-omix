from __future__ import annotations

import asyncio
import time
from dataclasses import dataclass, field
from typing import Final

import structlog

logger = structlog.get_logger("metaomix.ingestion.circuit")

DEFAULT_FAIL_THRESHOLD: Final[int] = 5
DEFAULT_RESET_SECONDS: Final[float] = 60.0 * 60.0


@dataclass
class CircuitBreaker:
    """Per-source circuit breaker.

    Trips after `fail_threshold` consecutive failures, blocks calls for
    `reset_seconds`, then transitions to half-open on the next call.
    """

    name: str
    fail_threshold: int = DEFAULT_FAIL_THRESHOLD
    reset_seconds: float = DEFAULT_RESET_SECONDS

    _failures: int = field(init=False, default=0)
    _opened_at: float | None = field(init=False, default=None)
    _lock: asyncio.Lock = field(init=False, default_factory=asyncio.Lock)

    @property
    def is_open(self) -> bool:
        if self._opened_at is None:
            return False
        return not time.monotonic() - self._opened_at >= self.reset_seconds

    async def before(self) -> None:
        async with self._lock:
            if self._opened_at is None:
                return
            elapsed = time.monotonic() - self._opened_at
            if elapsed >= self.reset_seconds:
                logger.info(
                    "circuit_half_open",
                    source=self.name,
                    seconds_open=int(elapsed),
                )
                self._opened_at = None
                self._failures = 0
                return
            raise CircuitOpenError(
                f"Circuit breaker for source '{self.name}' is OPEN. "
                f"Try again in {int(self.reset_seconds - elapsed)}s.",
                source=self.name,
                retry_after_seconds=int(self.reset_seconds - elapsed),
            )

    async def record_success(self) -> None:
        async with self._lock:
            self._failures = 0
            if self._opened_at is not None:
                logger.info("circuit_closed", source=self.name)
                self._opened_at = None
                from app.observability.metrics import circuit_breaker_state

                circuit_breaker_state.labels(source=self.name).set(0.0)

    async def record_failure(self) -> None:
        async with self._lock:
            self._failures += 1
            if self._failures >= self.fail_threshold and self._opened_at is None:
                self._opened_at = time.monotonic()
                logger.warning(
                    "circuit_opened",
                    source=self.name,
                    failures=self._failures,
                    reset_seconds=self.reset_seconds,
                )
                from app.observability.metrics import circuit_breaker_state

                circuit_breaker_state.labels(source=self.name).set(1.0)
                # Best-effort: persist the trip event in `audit_logs`.
                # Imports are deferred so the breaker stays usable in tests
                # that do not bring up the database.
                try:
                    from app.db.session import SessionLocal
                    from app.models.audit import AuditLog

                    async with SessionLocal() as session:
                        session.add(
                            AuditLog(
                                event="source_circuit_open",
                                actor="ingestion",
                                target_type="source",
                                target_id=self.name,
                                payload={
                                    "failures": self._failures,
                                    "reset_seconds": self.reset_seconds,
                                },
                                success=False,
                                message=f"Circuit breaker opened for source '{self.name}'.",
                            )
                        )
                        await session.commit()
                except Exception as exc:  # noqa: BLE001
                    logger.debug(
                        "circuit_audit_log_skipped", source=self.name, error=str(exc)
                    )


class CircuitOpenError(Exception):
    def __init__(
        self,
        message: str,
        *,
        source: str,
        retry_after_seconds: int,
    ) -> None:
        super().__init__(message)
        self.source = source
        self.retry_after_seconds = retry_after_seconds


class CircuitBreakerRegistry:
    def __init__(self) -> None:
        self._breakers: dict[str, CircuitBreaker] = {}
        self._lock = asyncio.Lock()

    async def get(
        self,
        name: str,
        *,
        fail_threshold: int = DEFAULT_FAIL_THRESHOLD,
        reset_seconds: float = DEFAULT_RESET_SECONDS,
    ) -> CircuitBreaker:
        async with self._lock:
            existing = self._breakers.get(name)
            if existing is not None:
                return existing
            breaker = CircuitBreaker(
                name=name,
                fail_threshold=fail_threshold,
                reset_seconds=reset_seconds,
            )
            self._breakers[name] = breaker
            return breaker

    def snapshot(self) -> list[dict[str, object]]:
        out: list[dict[str, object]] = []
        for b in self._breakers.values():
            out.append(
                {
                    "source": b.name,
                    "open": b.is_open,
                    "failures": b._failures,
                    "reset_seconds": b.reset_seconds,
                }
            )
        return out


breaker_registry = CircuitBreakerRegistry()
