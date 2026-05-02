from __future__ import annotations

from pathlib import Path

import pytest

from app.scripts.ground_truth import (
    cohen_kappa,
    compute_irr,
    label_to_score,
    load_ground_truth,
    parse_label,
)

GROUND_TRUTH_PATH = Path(__file__).parents[3] / "data" / "ground_truth.csv"


def test_ground_truth_file_exists_with_provisional_header() -> None:
    assert GROUND_TRUTH_PATH.exists(), "data/ground_truth.csv must exist"
    text = GROUND_TRUTH_PATH.read_text()
    assert "PROVISIONAL" in text.split("\n")[0]


def test_load_ground_truth_returns_at_least_50_rows() -> None:
    rows = load_ground_truth(GROUND_TRUTH_PATH)
    assert len(rows) >= 50


def test_parse_label_accepts_canonical_values() -> None:
    assert parse_label("high") == "high"
    assert parse_label("MODERATE") == "moderate"
    assert parse_label(" Low ") == "low"


def test_parse_label_rejects_invalid_values() -> None:
    with pytest.raises(ValueError):
        parse_label("medium")


def test_cohen_kappa_perfect_agreement_is_one() -> None:
    a = ["high", "moderate", "low", "low"]
    assert cohen_kappa(a, a) == pytest.approx(1.0)


def test_cohen_kappa_returns_negative_for_disagreement() -> None:
    a = ["high", "moderate", "low"]
    b = ["low", "high", "moderate"]
    kappa = cohen_kappa(a, b)
    assert kappa < 0.0


def test_compute_irr_summary_includes_distribution() -> None:
    rows = load_ground_truth(GROUND_TRUTH_PATH)
    summary = compute_irr(rows)
    assert summary.n == len(rows)
    assert sum(summary.consensus_distribution.values()) == len(rows)


def test_label_to_score_monotonic() -> None:
    assert label_to_score("low") < label_to_score("moderate") < label_to_score("high")
