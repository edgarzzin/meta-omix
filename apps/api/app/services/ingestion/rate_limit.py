from __future__ import annotations

import asyncio
import time
from collections import deque
from dataclasses import dataclass, field


@dataclass
class TokenBucket:
    rate_per_second: float
    capacity: float | None = None
    _tokens: float = field(init=False, default=0.0)
    _last_refill: float = field(init=False, default_factory=time.monotonic)
    _lock: asyncio.Lock = field(init=False, default_factory=asyncio.Lock)

    def __post_init__(self) -> None:
        if self.capacity is None:
            self.capacity = self.rate_per_second
        self._tokens = float(self.capacity)

    async def take(self, n: float = 1.0) -> None:
        async with self._lock:
            while True:
                now = time.monotonic()
                elapsed = now - self._last_refill
                self._tokens = min(
                    float(self.capacity or 1.0),
                    self._tokens + elapsed * self.rate_per_second,
                )
                self._last_refill = now
                if self._tokens >= n:
                    self._tokens -= n
                    return
                deficit = n - self._tokens
                wait_seconds = deficit / self.rate_per_second
                await asyncio.sleep(wait_seconds)


@dataclass
class SlidingWindowLimiter:
    max_calls: int
    window_seconds: float
    _events: deque[float] = field(init=False, default_factory=deque)
    _lock: asyncio.Lock = field(init=False, default_factory=asyncio.Lock)

    async def acquire(self) -> None:
        async with self._lock:
            now = time.monotonic()
            cutoff = now - self.window_seconds
            while self._events and self._events[0] < cutoff:
                self._events.popleft()
            if len(self._events) >= self.max_calls:
                wait = self._events[0] + self.window_seconds - now
                await asyncio.sleep(max(0.0, wait))
            self._events.append(time.monotonic())
