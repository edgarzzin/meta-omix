from __future__ import annotations

import asyncio

import pytest

from app.services.ingestion.circuit_breaker import (
    CircuitBreaker,
    CircuitBreakerRegistry,
    CircuitOpenError,
)


@pytest.mark.asyncio
async def test_circuit_breaker_opens_after_threshold() -> None:
    cb = CircuitBreaker(name="test", fail_threshold=3, reset_seconds=60.0)
    for _ in range(3):
        await cb.before()
        await cb.record_failure()

    with pytest.raises(CircuitOpenError):
        await cb.before()


@pytest.mark.asyncio
async def test_circuit_breaker_resets_on_success() -> None:
    cb = CircuitBreaker(name="test", fail_threshold=2, reset_seconds=60.0)
    await cb.before()
    await cb.record_failure()
    await cb.record_success()
    await cb.before()
    await cb.record_failure()
    await cb.record_failure()
    with pytest.raises(CircuitOpenError):
        await cb.before()


@pytest.mark.asyncio
async def test_circuit_breaker_half_open_after_window() -> None:
    cb = CircuitBreaker(name="test", fail_threshold=1, reset_seconds=0.1)
    await cb.before()
    await cb.record_failure()
    with pytest.raises(CircuitOpenError):
        await cb.before()
    await asyncio.sleep(0.15)
    await cb.before()
    await cb.record_success()


@pytest.mark.asyncio
async def test_registry_returns_same_breaker_for_same_name() -> None:
    registry = CircuitBreakerRegistry()
    a = await registry.get("foo")
    b = await registry.get("foo")
    assert a is b


@pytest.mark.asyncio
async def test_registry_snapshot_lists_each_breaker() -> None:
    registry = CircuitBreakerRegistry()
    await registry.get("alpha")
    await registry.get("beta")
    snapshot = registry.snapshot()
    names = {item["source"] for item in snapshot}
    assert {"alpha", "beta"}.issubset(names)
