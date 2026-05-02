from __future__ import annotations

import math

import pytest
from hypothesis import given
from hypothesis import settings as hypo_settings
from hypothesis import strategies as st

from app.services.scoring.difficulty import (
    difficulty_for_dataset,
    difficulty_score,
)


def _meta(**overrides):
    base = {
        "raw_size_gib": 5.0,
        "raw_data_available": True,
        "processed_data_available": False,
        "control_group": True,
        "data_type": "RNA-seq",
        "platform": "Illumina",
    }
    base.update(overrides)
    return base


def test_difficulty_in_bounds_for_typical_input() -> None:
    res = difficulty_score(_meta())
    assert 0.0 <= res.score <= 100.0


def test_processed_available_lowers_difficulty() -> None:
    raw_only = difficulty_score(_meta(processed_data_available=False))
    processed = difficulty_score(_meta(processed_data_available=True))
    assert processed.score < raw_only.score


def test_no_groups_increases_difficulty() -> None:
    grouped = difficulty_score(_meta(control_group=True))
    no_groups = difficulty_score(_meta(control_group=False))
    assert no_groups.score > grouped.score


def test_single_cell_harder_than_microarray() -> None:
    sc = difficulty_score(_meta(data_type="scRNA-seq"))
    micro = difficulty_score(_meta(data_type="microarray"))
    assert sc.score > micro.score


def test_huge_size_drives_difficulty_high() -> None:
    huge = difficulty_score(_meta(raw_size_gib=1500.0))
    small = difficulty_score(_meta(raw_size_gib=0.5))
    assert huge.score > small.score


def test_multi_platform_marks_batch_effects() -> None:
    multi = difficulty_score(_meta(platform="Illumina, Affymetrix"))
    single = difficulty_score(_meta(platform="Illumina"))
    assert multi.component_batch.normalized_score > single.component_batch.normalized_score


@given(
    size=st.floats(min_value=0.0, max_value=2000.0, allow_nan=False, allow_infinity=False),
    raw=st.booleans(),
    proc=st.booleans(),
    groups=st.booleans(),
)
@hypo_settings(max_examples=80, deadline=None)
def test_difficulty_score_bounded_under_property(
    size: float,
    raw: bool,
    proc: bool,
    groups: bool,
) -> None:
    res = difficulty_score(
        _meta(
            raw_size_gib=size,
            raw_data_available=raw,
            processed_data_available=proc,
            control_group=groups,
        )
    )
    assert math.isfinite(res.score)
    assert 0.0 <= res.score <= 100.0


def test_difficulty_for_dataset_handles_empty_metadata() -> None:
    class _Stub:
        sample_count = 0
        platform = None
        data_type = None
        raw_data_available = False
        processed_data_available = False
        metadata_normalized: dict = {}
        metadata_raw: dict = {}

    res = difficulty_for_dataset(_Stub())
    assert 0.0 <= res.score <= 100.0


def test_unknown_data_type_defaults_to_moderate() -> None:
    res = difficulty_score(_meta(data_type=None))
    assert res.component_technology.normalized_score == pytest.approx(50.0)
