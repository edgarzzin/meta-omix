from __future__ import annotations

import math

import pytest
from hypothesis import given
from hypothesis import settings as hypo_settings
from hypothesis import strategies as st

from app.services.scoring.engine import OpportunityScoreEngine
from app.services.scoring.weights import DEFAULT_WEIGHTS, ScoreWeights


def test_weights_sum_to_one() -> None:
    DEFAULT_WEIGHTS.validate()


def test_engine_returns_in_bounds() -> None:
    engine = OpportunityScoreEngine()
    result = engine.compute_from_metadata(
        {
            "sample_count": 240,
            "citations_count": 3,
            "papers_derived_count": 1,
            "disease": "Alzheimer disease",
            "disease_category": "neurodegeneration",
            "data_type": "RNA-seq",
            "year": 2021,
            "summary": "RNA-seq of brain tissue from patients and controls.",
            "organism": "Homo sapiens",
            "tissue": "brain",
            "platform": "Illumina",
            "control_group": True,
        }
    )
    assert 0.0 <= result.final_score <= 100.0
    assert result.weights.total() == pytest.approx(1.0)
    for c in (
        result.sample,
        result.metadata,
        result.underexploration,
        result.disease,
        result.data_type,
        result.recency,
    ):
        assert 0.0 <= c.normalized_score <= 100.0


def test_high_value_dataset_scores_high() -> None:
    engine = OpportunityScoreEngine()
    high = engine.compute_from_metadata(
        {
            "sample_count": 600,
            "citations_count": 1,
            "papers_derived_count": 0,
            "disease": "lung cancer",
            "data_type": "scRNA-seq",
            "year": 2022,
            "summary": "Single-cell atlas of lung adenocarcinoma " * 6,
            "organism": "Homo sapiens",
            "tissue": "lung",
            "platform": "10x Genomics",
            "control_group": True,
        }
    )
    assert high.final_score >= 70.0


def test_low_value_dataset_scores_low() -> None:
    engine = OpportunityScoreEngine()
    low = engine.compute_from_metadata(
        {
            "sample_count": 4,
            "citations_count": 80,
            "papers_derived_count": 12,
            "disease": None,
            "data_type": "microarray",
            "year": 2008,
            "summary": "",
        }
    )
    assert low.final_score <= 60.0


@given(
    samples=st.integers(min_value=0, max_value=10000),
    citations=st.integers(min_value=0, max_value=2000),
    derived=st.integers(min_value=0, max_value=300),
    year=st.integers(min_value=1990, max_value=2026),
)
@hypo_settings(max_examples=80, deadline=None)
def test_score_is_finite_and_bounded(samples: int, citations: int, derived: int, year: int) -> None:
    engine = OpportunityScoreEngine()
    r = engine.compute_from_metadata(
        {
            "sample_count": samples,
            "citations_count": citations,
            "papers_derived_count": derived,
            "year": year,
            "data_type": "RNA-seq",
            "disease": "diabetes",
            "summary": "x" * 200,
            "organism": "Homo sapiens",
            "tissue": "blood",
            "platform": "Illumina",
        }
    )
    assert math.isfinite(r.final_score)
    assert 0.0 <= r.final_score <= 100.0


def test_custom_weights_validate() -> None:
    with pytest.raises(ValueError):
        ScoreWeights(
            sample=0.5,
            metadata=0.5,
            underexploration=0.5,
            disease=0.0,
            data_type=0.0,
            recency=0.0,
        ).validate()
