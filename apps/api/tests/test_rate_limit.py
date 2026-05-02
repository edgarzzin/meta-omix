from __future__ import annotations

import asyncio
import time

import pytest

from app.services.ingestion.rate_limit import SlidingWindowLimiter, TokenBucket


@pytest.mark.asyncio
async def test_token_bucket_acquires_tokens() -> None:
    bucket = TokenBucket(rate_per_second=10.0, capacity=2.0)
    start = time.monotonic()
    await bucket.take()
    await bucket.take()
    elapsed = time.monotonic() - start
    assert elapsed < 0.05


@pytest.mark.asyncio
async def test_token_bucket_throttles_when_empty() -> None:
    bucket = TokenBucket(rate_per_second=10.0, capacity=1.0)
    await bucket.take()
    start = time.monotonic()
    await bucket.take()
    elapsed = time.monotonic() - start
    assert elapsed >= 0.05


@pytest.mark.asyncio
async def test_sliding_window_limiter_blocks_when_full() -> None:
    limiter = SlidingWindowLimiter(max_calls=3, window_seconds=0.2)
    for _ in range(3):
        await limiter.acquire()
    start = time.monotonic()
    await limiter.acquire()
    elapsed = time.monotonic() - start
    assert elapsed >= 0.05


@pytest.mark.asyncio
async def test_sliding_window_concurrent_acquires() -> None:
    limiter = SlidingWindowLimiter(max_calls=3, window_seconds=0.05)
    await asyncio.gather(*(limiter.acquire() for _ in range(3)))
