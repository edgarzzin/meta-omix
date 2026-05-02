from __future__ import annotations

from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.scripts.backup_postgres import (
    BACKUP_PREFIX,
    _async_backup,
    _enforce_retention,
)


class _FakeStorage:
    def __init__(self) -> None:
        self.name = "fake"
        self.uploaded: list[tuple[str, int]] = []
        self.deleted: list[str] = []

    async def put_object(
        self,
        key: str,
        data: bytes,
        *,
        content_type: str | None = None,
        metadata: dict[str, str] | None = None,
    ) -> Any:
        self.uploaded.append((key, len(data)))
        return MagicMock(key=key, size=len(data))

    async def list_objects(self, prefix: str = "", *, max_keys: int = 1000):
        now = datetime.now(UTC)
        return [
            MagicMock(
                key=f"{prefix}/old.dump",
                last_modified=now - timedelta(days=60),
            ),
            MagicMock(
                key=f"{prefix}/recent.dump",
                last_modified=now - timedelta(days=2),
            ),
        ]

    async def delete_object(self, key: str) -> None:
        self.deleted.append(key)


@pytest.mark.asyncio
async def test_async_backup_runs_pg_dump_and_uploads(tmp_path: Path, monkeypatch) -> None:
    storage = _FakeStorage()

    async def _get_storage() -> Any:
        return storage

    monkeypatch.setattr("app.scripts.backup_postgres.get_storage", _get_storage)

    def _fake_run(cmd, **kwargs):  # type: ignore[no-untyped-def]
        # Simulate pg_dump writing to the file argument after `--file`
        idx = cmd.index("--file") + 1
        Path(cmd[idx]).write_bytes(b"DUMP-PAYLOAD")
        proc = MagicMock()
        proc.returncode = 0
        proc.stderr = b""
        return proc

    with patch("subprocess.run", side_effect=_fake_run):
        result = await _async_backup(retention_days=30)

    assert storage.uploaded
    key, size = storage.uploaded[0]
    assert key.startswith(BACKUP_PREFIX + "/metaomix-")
    assert size == len(b"DUMP-PAYLOAD")
    assert result["deleted_old"] == 1


@pytest.mark.asyncio
async def test_enforce_retention_removes_old() -> None:
    storage = _FakeStorage()
    deleted = await _enforce_retention(storage, retention_days=30)
    assert deleted == 1
    assert storage.deleted == [f"{BACKUP_PREFIX}/old.dump"]


@pytest.mark.asyncio
async def test_pg_dump_failure_propagates(monkeypatch) -> None:
    storage = _FakeStorage()
    monkeypatch.setattr(
        "app.scripts.backup_postgres.get_storage",
        AsyncMock(return_value=storage),
    )

    def _fake_run(cmd, **kwargs):  # type: ignore[no-untyped-def]
        proc = MagicMock()
        proc.returncode = 1
        proc.stderr = b"connection refused"
        return proc

    with patch("subprocess.run", side_effect=_fake_run):
        from app.errors import AppError

        with pytest.raises(AppError):
            await _async_backup(retention_days=10)
