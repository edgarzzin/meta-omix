"""In-process DuckDB engine for ad-hoc analytics.

Use cases (notebook generator, opportunity dashboards, report exporter):

* Read GEO SOFT files, CSV, TSV, Parquet, NDJSON in a single SQL statement.
* Join those external files against the live Postgres datasets via the
  `httpfs` and `postgres_scanner` extensions when the user opts in.

The engine deliberately runs **in-process** so it inherits the local-first
guarantee: no separate service, no network egress beyond the Postgres
connection that already lives inside the user's Compose stack.
"""

from __future__ import annotations

import threading
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import duckdb
import structlog

from app.config import settings

logger = structlog.get_logger("metaomix.bio.duckdb")


@dataclass(slots=True)
class QueryResult:
    columns: list[str]
    rows: list[tuple[Any, ...]]

    def to_dicts(self) -> list[dict[str, Any]]:
        return [dict(zip(self.columns, row, strict=True)) for row in self.rows]


class DuckDBSession:
    """Thin wrapper around `duckdb.DuckDBPyConnection`.

    Encapsulates extension loading, Postgres attach helpers, and CSV/Parquet
    convenience methods. Sessions are cheap — create one per task.
    """

    def __init__(self, *, db_path: str | None = None) -> None:
        # `:memory:` (default) gives full isolation across notebooks. Pass a
        # path to persist (used by long-running enrichment jobs).
        self._conn = duckdb.connect(database=db_path or ":memory:", read_only=False)
        self._installed: set[str] = set()

    @property
    def conn(self) -> duckdb.DuckDBPyConnection:
        return self._conn

    def close(self) -> None:
        try:
            self._conn.close()
        except Exception as exc:  # noqa: BLE001
            logger.debug("duckdb_close_failed", error=str(exc))

    def __enter__(self) -> DuckDBSession:
        return self

    def __exit__(self, *_: object) -> None:
        self.close()

    def _ensure(self, *extensions: str) -> None:
        for ext in extensions:
            if ext in self._installed:
                continue
            try:
                self._conn.execute(f"INSTALL {ext}; LOAD {ext};")
                self._installed.add(ext)
            except duckdb.Error as exc:
                logger.warning("duckdb_extension_install_failed", ext=ext, error=str(exc))

    def attach_postgres(self, *, alias: str = "pg", url: str | None = None) -> None:
        self._ensure("postgres")
        dsn = url or _to_libpq(settings.alembic_database_url)
        self._conn.execute(
            f"ATTACH '{dsn}' AS {alias} (TYPE POSTGRES, READ_ONLY);"
        )

    def read_csv(self, path: str | Path, *, view: str = "csv_data", **opts: Any) -> None:
        opts.setdefault("HEADER", True)
        opts.setdefault("AUTO_DETECT", True)
        clauses = ", ".join(f"{k}={_format_value(v)}" for k, v in opts.items())
        self._conn.execute(
            f"CREATE OR REPLACE VIEW {view} AS "
            f"SELECT * FROM read_csv_auto('{path}', {clauses});"
        )

    def read_parquet(self, path: str | Path, *, view: str = "parquet_data") -> None:
        self._conn.execute(
            f"CREATE OR REPLACE VIEW {view} AS "
            f"SELECT * FROM read_parquet('{path}');"
        )

    def read_geo_soft(self, path: str | Path, *, view: str = "soft_table") -> None:
        """Parse the per-sample table block of a GEO SOFT file.

        The SOFT format wraps tabular data in `!sample_table_begin` /
        `!sample_table_end` markers. We extract those rows into a temp file
        and let DuckDB's TSV reader handle types.
        """
        text = Path(path).read_text(encoding="utf-8")
        in_block = False
        rows: list[str] = []
        for line in text.splitlines():
            if line.startswith("!sample_table_begin"):
                in_block = True
                continue
            if line.startswith("!sample_table_end"):
                in_block = False
                continue
            if in_block:
                rows.append(line)
        tmp = Path(path).with_suffix(".soft.tsv")
        tmp.write_text("\n".join(rows), encoding="utf-8")
        self._conn.execute(
            f"CREATE OR REPLACE VIEW {view} AS "
            f"SELECT * FROM read_csv_auto('{tmp}', DELIM='\t', HEADER=TRUE);"
        )

    def query(self, sql: str, params: Iterable[Any] | None = None) -> QueryResult:
        cur = self._conn.execute(sql, list(params or []))
        cols = [d[0] for d in cur.description or []]
        rows = cur.fetchall()
        return QueryResult(columns=cols, rows=rows)

    def fetch_dicts(self, sql: str, params: Iterable[Any] | None = None) -> list[dict[str, Any]]:
        return self.query(sql, params).to_dicts()


_singleton_lock = threading.Lock()
_singleton: DuckDBSession | None = None


def get_duckdb() -> DuckDBSession:
    """Lazy singleton for code paths that want a shared session."""
    global _singleton
    with _singleton_lock:
        if _singleton is None:
            _singleton = DuckDBSession()
    return _singleton


def _to_libpq(sa_url: str) -> str:
    """Convert an SQLAlchemy URL to a libpq DSN.

    `postgresql+psycopg://user:pass@host:5432/db?option=value`
        -> `postgresql://user:pass@host:5432/db?option=value`
    """
    return sa_url.replace("postgresql+psycopg", "postgresql").replace(
        "postgresql+asyncpg", "postgresql"
    )


def _format_value(value: Any) -> str:
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    return f"'{value}'"
