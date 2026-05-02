from __future__ import annotations

from pathlib import Path

import pytest

from app.bio.duckdb_engine import DuckDBSession


def test_duckdb_session_runs_basic_query() -> None:
    with DuckDBSession() as session:
        result = session.query("SELECT 1 + 1 AS two")
        assert result.columns == ["two"]
        assert result.rows == [(2,)]


def test_duckdb_reads_csv(tmp_path: Path) -> None:
    csv = tmp_path / "samples.csv"
    csv.write_text(
        "sample,disease,n\nGSM1,AD,100\nGSM2,Control,80\n",
        encoding="utf-8",
    )
    with DuckDBSession() as session:
        session.read_csv(csv, view="samples")
        rows = session.fetch_dicts("SELECT disease, sum(n) AS total FROM samples GROUP BY disease ORDER BY disease")
    assert {r["disease"] for r in rows} == {"AD", "Control"}
    assert sum(r["total"] for r in rows) == 180


def test_duckdb_parses_geo_soft_block(tmp_path: Path) -> None:
    soft = tmp_path / "GSE123.soft"
    soft.write_text(
        "\n".join(
            [
                "!sample_table_begin",
                "ID_REF\tValue",
                "GENE_A\t1.5",
                "GENE_B\t3.2",
                "GENE_C\t0.4",
                "!sample_table_end",
            ]
        ),
        encoding="utf-8",
    )
    with DuckDBSession() as session:
        session.read_geo_soft(soft)
        result = session.fetch_dicts("SELECT * FROM soft_table ORDER BY ID_REF")
    assert [r["ID_REF"] for r in result] == ["GENE_A", "GENE_B", "GENE_C"]


def test_duckdb_singleton_returns_same_instance() -> None:
    from app.bio.duckdb_engine import get_duckdb

    a = get_duckdb()
    b = get_duckdb()
    assert a is b


def test_quoting_helpers_handle_bool_and_strings() -> None:
    from app.bio.duckdb_engine import _format_value

    assert _format_value(True) == "TRUE"
    assert _format_value(False) == "FALSE"
    assert _format_value(42) == "42"
    assert _format_value("x") == "'x'"


@pytest.mark.parametrize(
    "input_url,expected",
    [
        (
            "postgresql+psycopg://u:p@h:5432/d",
            "postgresql://u:p@h:5432/d",
        ),
        (
            "postgresql+asyncpg://u:p@h/d?sslmode=require",
            "postgresql://u:p@h/d?sslmode=require",
        ),
    ],
)
def test_libpq_conversion(input_url: str, expected: str) -> None:
    from app.bio.duckdb_engine import _to_libpq

    assert _to_libpq(input_url) == expected
