"""Property-based tests for the Opportunity Score engine (QA-030)."""

from __future__ import annotations

import math
from datetime import UTC, datetime

import pytest
from hypothesis import HealthCheck, assume, given, settings as hyp_settings, strategies as st

from app.services.scoring.components import (
    data_type_score,
    disease_relevance_score,
    metadata_quality_score,
    recency_score,
    sample_score,
    underexploration_score,
)
from app.services.scoring.engine import OpportunityScoreEngine
from app.services.scoring.weights import DEFAULT_WEIGHTS, ScoreWeights


_metadata_strategy = st.fixed_dictionaries(
    {
        "title": st.text(min_size=0, max_size=80),
        "summary": st.text(min_size=0, max_size=2000),
        "organism": st.sampled_from(
            ["Homo sapiens", "Mus musculus", "Rattus norvegicus", None]
        ),
        "disease": st.sampled_from(
            ["alzheimer", "cancer", "diabetes", "lupus", "rare disease", None]
        ),
        "disease_category": st.sampled_from(
            ["neurology", "oncology", "metabolic", "autoimmune", None]
        ),
        "tissue": st.sampled_from(["brain", "blood", "liver", "kidney", None]),
        "data_type": st.sampled_from(
            ["RNA-seq", "scRNA-seq", "ChIP-seq", "ATAC-seq", "microbiome", None]
        ),
        "platform": st.sampled_from(
            ["Illumina NovaSeq", "Illumina HiSeq", "10x Chromium", None]
        ),
        "year": st.one_of(st.none(), st.integers(min_value=1990, max_value=2030)),
        "sample_count": st.integers(min_value=0, max_value=10_000),
        "citations_count": st.integers(min_value=0, max_value=2_000),
        "papers_derived_count": st.integers(min_value=0, max_value=500),
        "source_url": st.sampled_from(["https://example.org/x", None]),
    },
)


@hyp_settings(
    max_examples=120,
    suppress_health_check=[HealthCheck.too_slow],
    deadline=None,
)
@given(meta=_metadata_strategy)
def test_final_score_in_range(meta: dict) -> None:
    engine = OpportunityScoreEngine()
    result = engine.compute_from_metadata(meta)
    assert 0.0 <= result.final_score <= 100.0
    assert math.isfinite(result.final_score)
    for component in (
        result.sample,
        result.metadata,
        result.underexploration,
        result.disease,
        result.data_type,
        result.recency,
    ):
        assert 0.0 <= component.normalized_score <= 100.0


@hyp_settings(max_examples=50, deadline=None)
@given(
    sample=st.integers(min_value=0, max_value=100_000),
    citations=st.integers(min_value=0, max_value=10_000),
    derived=st.integers(min_value=0, max_value=2_000),
    year=st.one_of(st.none(), st.integers(min_value=1980, max_value=2030)),
)
def test_individual_components_clamped(
    sample: int, citations: int, derived: int, year: int | None
) -> None:
    now = datetime.now(UTC)
    sc = sample_score(sample)
    uc = underexploration_score(
        citations_count=citations,
        papers_derived_count=derived,
        year=year,
        sample_count=sample,
        now=now,
    )
    rc = recency_score(year, now=now)
    assert 0.0 <= sc.normalized_score <= 100.0
    assert 0.0 <= uc.normalized_score <= 100.0
    assert 0.0 <= rc.normalized_score <= 100.0


@hyp_settings(max_examples=40, deadline=None)
@given(meta=_metadata_strategy)
def test_score_is_monotonic_in_metadata(meta: dict) -> None:
    """Adding metadata fields can only raise (or keep) the metadata score."""
    base = dict(meta)
    base["disease"] = None
    base["organism"] = None
    base["tissue"] = None
    base_score = metadata_quality_score(base).normalized_score
    enriched = dict(base)
    enriched["disease"] = "alzheimer"
    enriched["organism"] = "Homo sapiens"
    enriched["tissue"] = "brain"
    enriched_score = metadata_quality_score(enriched).normalized_score
    assert enriched_score + 1e-6 >= base_score


@hyp_settings(max_examples=30, deadline=None)
@given(
    weights=st.lists(
        st.floats(min_value=0.001, max_value=1.0, allow_nan=False, allow_infinity=False),
        min_size=6,
        max_size=6,
    )
)
def test_weights_normalised_yield_in_range(weights: list[float]) -> None:
    total = sum(weights)
    assume(total > 0)
    normed = [w / total for w in weights]
    w = ScoreWeights(
        sample=normed[0],
        metadata=normed[1],
        underexploration=normed[2],
        disease=normed[3],
        data_type=normed[4],
        recency=normed[5],
    )
    engine = OpportunityScoreEngine(weights=w)
    result = engine.compute_from_metadata(
        {
            "title": "x",
            "sample_count": 200,
            "citations_count": 3,
            "papers_derived_count": 1,
            "disease": "cancer",
            "data_type": "RNA-seq",
            "year": 2022,
            "organism": "Homo sapiens",
            "tissue": "blood",
            "platform": "Illumina",
            "summary": "A short summary.",
        }
    )
    assert 0.0 <= result.final_score <= 100.0


@pytest.mark.parametrize(
    "data_type",
    ["scRNA-seq", "RNA-seq", "ChIP-seq", "ATAC-seq", "microbiome", None],
)
def test_data_type_score_in_range(data_type: str | None) -> None:
    c = data_type_score(data_type)
    assert 0.0 <= c.normalized_score <= 100.0


def test_default_weights_are_normalised() -> None:
    assert abs(DEFAULT_WEIGHTS.total() - 1.0) < 1e-6


def test_disease_relevance_handles_unknown() -> None:
    c = disease_relevance_score("very obscure disease")
    assert 0.0 <= c.normalized_score <= 100.0
