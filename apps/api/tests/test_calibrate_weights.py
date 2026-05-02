from __future__ import annotations

from pathlib import Path

import pytest

from app.scripts.calibrate_weights import (
    PRIOR_WEIGHTS,
    _grid_iterate,
    _pearson,
    _spearman,
    evaluate_weights,
    grid_search,
    load_dataset_metadata,
    render_weights_module,
)
from app.scripts.ground_truth import load_ground_truth

ROOT = Path(__file__).parents[3]


def test_grid_iterate_yields_normalized_weights() -> None:
    count = 0
    for w in _grid_iterate(step=0.1):
        assert abs(w.total() - 1.0) < 1e-6
        for v in w.as_dict().values():
            assert v >= 0.05 - 1e-9
        count += 1
        if count > 10:
            break
    assert count > 0


def test_pearson_perfect_correlation_returns_one() -> None:
    xs = [1.0, 2.0, 3.0, 4.0]
    ys = [2.0, 4.0, 6.0, 8.0]
    assert _pearson(xs, ys) == pytest.approx(1.0)


def test_spearman_handles_ties() -> None:
    xs = [1.0, 1.0, 2.0, 3.0]
    ys = [4.0, 5.0, 6.0, 7.0]
    r = _spearman(xs, ys)
    assert -1.0 <= r <= 1.0


def test_evaluate_weights_returns_metrics() -> None:
    rows = load_ground_truth(ROOT / "data" / "ground_truth.csv")
    metadata = load_dataset_metadata(ROOT / "data" / "dataset_metadata.csv")
    from app.services.scoring.weights import DEFAULT_WEIGHTS

    res = evaluate_weights(DEFAULT_WEIGHTS, rows=rows, metadata=metadata)
    assert res.n_evaluated == len(rows)
    assert res.rmse > 0
    assert -1.0 <= res.pearson_r <= 1.0
    assert -1.0 <= res.spearman_r <= 1.0


def test_grid_search_finds_a_winning_candidate() -> None:
    rows = load_ground_truth(ROOT / "data" / "ground_truth.csv")
    metadata = load_dataset_metadata(ROOT / "data" / "dataset_metadata.csv")
    best, history = grid_search(rows, metadata, step=0.1)
    assert len(history) > 0
    assert all(best.mse <= h.mse for h in history)


def test_render_weights_module_produces_valid_python() -> None:
    rows = load_ground_truth(ROOT / "data" / "ground_truth.csv")
    metadata = load_dataset_metadata(ROOT / "data" / "dataset_metadata.csv")
    best, _ = grid_search(rows, metadata, step=0.1)
    rendered = render_weights_module(best)
    assert "ScoreWeights" in rendered
    assert "DEFAULT_WEIGHTS = ScoreWeights()" in rendered
    namespace: dict[str, object] = {}
    exec(compile(rendered, "<rendered>", "exec"), namespace)
    sw = namespace["ScoreWeights"]
    instance = sw()  # type: ignore[operator]
    assert abs(instance.total() - 1.0) < 1e-6
    assert all(v >= 0.0 for v in instance.as_dict().values())


def test_prior_weights_sum_to_one() -> None:
    assert sum(PRIOR_WEIGHTS.values()) == pytest.approx(1.0)
