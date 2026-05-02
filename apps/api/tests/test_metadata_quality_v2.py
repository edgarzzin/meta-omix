from __future__ import annotations

import pytest

from app.services.scoring.metadata_quality_v2 import (
    QUALITY_FIELDS,
    compute_metadata_quality,
)


def test_weights_sum_to_one() -> None:
    total = sum(w for _, w, _ in QUALITY_FIELDS)
    assert abs(total - 1.0) < 1e-6


def test_empty_metadata_scores_zero() -> None:
    result = compute_metadata_quality({})
    assert result.final_score == 0.0
    assert all(f.coverage == 0.0 for f in result.fields)


def test_full_metadata_caps_at_100() -> None:
    full = {
        "disease": "Alzheimer disease",
        "organism": "Homo sapiens",
        "tissue": "brain",
        "data_type": "RNA-seq",
        "platform": "Illumina NovaSeq",
        "year": 2023,
        "sample_count": 120,
        "summary": "x" * 800,
        "source_url": "https://example.org/study",
        "ontology_terms": {"MeSH": "D000544", "EFO": "EFO_0000249", "Mondo": "MONDO_x"},
        "control_group": "case-control",
        "raw_files_url": "https://example.org/raw",
    }
    result = compute_metadata_quality(full)
    assert result.final_score == 100.0
    assert "group_structure" in result.structural_bonuses
    assert "raw_files_link" in result.structural_bonuses
    assert "multi_ontology" in result.structural_bonuses


def test_penalty_curve_amplifies_top_end() -> None:
    half = {
        "disease": "alzheimer",
        "organism": "Homo sapiens",
        "tissue": "brain",
        "data_type": "RNA-seq",
        "platform": "ill",
    }
    result_half = compute_metadata_quality(half)
    full_no_bonus = dict(half) | {
        "year": 2023,
        "sample_count": 50,
        "summary": "y" * 600,
        "source_url": "https://x",
        "ontology_terms": {"MeSH": "D"},
    }
    result_full = compute_metadata_quality(full_no_bonus)
    # ~50% coverage produces > linear half (50)
    assert result_half.base_score > 45.0
    assert result_full.final_score > result_half.final_score
    assert result_full.final_score >= 95.0


def test_summary_length_grades() -> None:
    short = compute_metadata_quality({"summary": "x" * 50})
    long_ = compute_metadata_quality({"summary": "x" * 600})
    summary_short = next(f for f in short.fields if f.field == "summary")
    summary_long = next(f for f in long_.fields if f.field == "summary")
    assert summary_short.coverage == pytest.approx(50 / 600)
    assert summary_long.coverage == 1.0


def test_sample_count_zero_is_no_credit() -> None:
    result = compute_metadata_quality({"sample_count": 0})
    sc_field = next(f for f in result.fields if f.field == "sample_count")
    assert sc_field.coverage == 0.0
