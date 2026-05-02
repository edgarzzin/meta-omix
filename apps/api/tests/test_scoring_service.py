from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.services.scoring.engine import OpportunityScoreEngine, ScoreResult
from app.services.scoring.service import ScoringService


def _make_dataset() -> SimpleNamespace:
    return SimpleNamespace(
        id="00000000-0000-0000-0000-000000000001",
        sample_count=120,
        citations_count=3,
        papers_derived_count=1,
        disease="alzheimer disease",
        disease_category="neurodegeneration",
        tissue="brain",
        data_type="RNA-seq",
        platform="Illumina",
        year=2021,
        summary="rna-seq study of brain tissue " * 5,
        organism="Homo sapiens",
        source_url="http://example.com",
        raw_files_url=None,
        metadata_normalized={"control_group": True},
        metadata_raw={},
        raw_data_available=True,
        processed_data_available=False,
        sample_score=None,
        metadata_quality_score=None,
        underexploration_score=None,
        disease_relevance_score=None,
        data_type_score=None,
        recency_score=None,
        opportunity_score=None,
        difficulty_score=None,
        score_explanation=None,
    )


@pytest.mark.asyncio
async def test_score_dataset_assigns_scores_and_persists_breakdown() -> None:
    session = MagicMock()
    session.add = MagicMock()
    session.flush = AsyncMock()

    svc = ScoringService(session)
    dataset = _make_dataset()
    result = await svc.score_dataset(dataset)

    assert isinstance(result, ScoreResult)
    assert dataset.opportunity_score == result.final_score
    assert dataset.sample_score is not None
    assert dataset.metadata_quality_score is not None
    assert dataset.underexploration_score is not None
    assert dataset.disease_relevance_score is not None
    assert dataset.data_type_score is not None
    assert dataset.recency_score is not None
    assert dataset.difficulty_score is not None
    session.add.assert_called_once()
    session.flush.assert_awaited()


def test_engine_with_custom_weights_validates() -> None:
    from app.services.scoring.weights import ScoreWeights

    weights = ScoreWeights(
        sample=0.20,
        metadata=0.20,
        underexploration=0.20,
        disease=0.20,
        data_type=0.10,
        recency=0.10,
    )
    engine = OpportunityScoreEngine(weights=weights)
    result = engine.compute_from_metadata({"sample_count": 100, "year": 2022})
    assert result.weights is weights
    assert 0.0 <= result.final_score <= 100.0


def test_engine_handles_missing_data_gracefully() -> None:
    engine = OpportunityScoreEngine()
    result = engine.compute_from_metadata({})
    assert 0.0 <= result.final_score <= 100.0
    for c in (
        result.sample,
        result.metadata,
        result.underexploration,
        result.disease,
        result.data_type,
        result.recency,
    ):
        assert 0.0 <= c.normalized_score <= 100.0
