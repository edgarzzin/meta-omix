from __future__ import annotations

import pytest

from app.ai.embedding_cache import (
    CacheStats,
    EmbeddingCache,
    _decode_vector,
    _encode_vector,
    text_hash,
)


def test_text_hash_is_deterministic() -> None:
    a = text_hash("hello world")
    b = text_hash("hello world")
    c = text_hash("hello world ")
    assert a == b
    assert a != c
    assert len(a) == 40


def test_encode_decode_roundtrip() -> None:
    vec = [0.1, -0.5, 1.25, 3.14159, -9.0]
    blob = _encode_vector(vec)
    assert isinstance(blob, bytes)
    out = _decode_vector(blob)
    assert len(out) == len(vec)
    for a, b in zip(out, vec, strict=True):
        assert a == pytest.approx(b, abs=1e-6)


def test_cache_stats_zero_default() -> None:
    s = CacheStats()
    assert s.hits == 0
    assert s.misses == 0


@pytest.mark.asyncio
async def test_cache_falls_back_gracefully_when_redis_unavailable() -> None:
    cache = EmbeddingCache(url="redis://127.0.0.1:1/0")
    # MGET against a non-existent broker → caught and returns Nones.
    out, stats = await cache.get_many("model-x", ["one", "two"])
    assert out == [None, None]
    assert stats.misses == 2
    written = await cache.set_many("model-x", [("one", [0.1]), ("two", [0.2])])
    assert written in (0, 2)  # depends on whether socket fails fast
    await cache.close()


def test_cache_key_format() -> None:
    cache = EmbeddingCache()
    key = cache._key("pubmedbert", "alzheimer")
    assert key.startswith("metaomix:emb:pubmedbert:")
    assert len(key.rsplit(":", 1)[-1]) == 40
