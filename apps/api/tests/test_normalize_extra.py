from __future__ import annotations

from app.services.ingestion.normalize import (
    _coerce_year,
    detect_data_type,
    normalize_metadata,
    normalize_organism,
)


def test_coerce_year_from_int() -> None:
    assert _coerce_year(2020) == 2020
    assert _coerce_year(1500) is None
    assert _coerce_year(None) is None
    assert _coerce_year("2022/05/14") == 2022
    assert _coerce_year("invalid") is None
    assert _coerce_year("") is None


def test_normalize_organism_unknown_passthrough() -> None:
    assert normalize_organism("Klebsiella pneumoniae") == "Klebsiella pneumoniae"
    assert normalize_organism("xyz") == "Xyz"


def test_detect_data_type_proteomics_and_imaging() -> None:
    assert detect_data_type("Proteomics analysis") == "proteomics"
    assert detect_data_type("imaging dataset") == "imaging"


def test_normalize_metadata_handles_string_sample_count() -> None:
    out = normalize_metadata({"title": "x", "sample_count": "abc"})
    assert out["sample_count"] == 0


def test_normalize_metadata_propagates_links() -> None:
    out = normalize_metadata(
        {
            "title": "x",
            "source_url": "http://example.com",
            "raw_files_url": "ftp://example.com",
        }
    )
    assert out["source_url"] == "http://example.com"
    assert out["raw_files_url"] == "ftp://example.com"
