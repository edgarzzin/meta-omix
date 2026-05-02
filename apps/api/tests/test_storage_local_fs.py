from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

from app.storage.base import ObjectNotFoundError
from app.storage.local_fs_backend import LocalFSStorage

if TYPE_CHECKING:
    from pathlib import Path


@pytest.fixture
def storage(tmp_path: Path) -> LocalFSStorage:
    return LocalFSStorage(root=tmp_path / "store")


@pytest.mark.asyncio
async def test_put_and_get_roundtrip(storage: LocalFSStorage) -> None:
    obj = await storage.put_object(
        "datasets/abc.json",
        b'{"hello": "world"}',
        content_type="application/json",
        metadata={"source": "test"},
    )
    assert obj.size == 18
    retrieved = await storage.get_object("datasets/abc.json")
    assert retrieved == b'{"hello": "world"}'


@pytest.mark.asyncio
async def test_head_object_returns_metadata(storage: LocalFSStorage) -> None:
    await storage.put_object("a/b/c.txt", b"hello", content_type="text/plain")
    head = await storage.head_object("a/b/c.txt")
    assert head.size == 5
    assert head.content_type == "text/plain"


@pytest.mark.asyncio
async def test_get_missing_raises(storage: LocalFSStorage) -> None:
    with pytest.raises(ObjectNotFoundError):
        await storage.get_object("does-not-exist")


@pytest.mark.asyncio
async def test_delete_removes_blob_and_meta(storage: LocalFSStorage) -> None:
    await storage.put_object("k", b"x")
    await storage.delete_object("k")
    with pytest.raises(ObjectNotFoundError):
        await storage.get_object("k")


@pytest.mark.asyncio
async def test_list_objects_returns_only_blobs_under_prefix(
    storage: LocalFSStorage,
) -> None:
    await storage.put_object("a/x", b"1")
    await storage.put_object("a/y", b"2")
    await storage.put_object("b/z", b"3")

    items = await storage.list_objects(prefix="a/")
    keys = sorted(item.key for item in items)
    assert keys == ["a/x", "a/y"]


@pytest.mark.asyncio
async def test_path_traversal_is_blocked(storage: LocalFSStorage) -> None:
    from app.errors import AppError

    with pytest.raises(AppError):
        await storage.put_object("../escape", b"x")


@pytest.mark.asyncio
async def test_health_check_true_when_root_exists(storage: LocalFSStorage) -> None:
    assert await storage.health_check() is True


@pytest.mark.asyncio
async def test_stream_object_yields_full_content(storage: LocalFSStorage) -> None:
    await storage.put_object("big", b"x" * 200_000)
    chunks = []
    async for chunk in storage.stream_object("big"):
        chunks.append(chunk)
    assert b"".join(chunks) == b"x" * 200_000
