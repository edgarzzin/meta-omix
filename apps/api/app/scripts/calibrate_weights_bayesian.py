"""Bayesian-optimisation refinement for the Opportunity Score weights.

Delta added on top of `BE-SCORE-010` to satisfy the spirit of `SCI-002`:
finer-grained calibration than the 0.05-step grid search without paying
the combinatorial cost of a denser grid.

Implementation: scikit-optimize `gp_minimize` over the 5-dimensional
simplex (the sixth weight is implicit so the six sum to 1.0). The
objective re-uses `evaluate_weights` from `calibrate_weights.py` so we
inherit the same L2 prior regularisation. The script writes a new
`weights.py` only when `--write` is passed AND the optimum beats the
current grid baseline.

Run:

    docker compose exec api uv run python -m app.scripts.calibrate_weights_bayesian \\
        --metadata data/dataset_metadata.csv \\
        --ground-truth data/ground_truth.csv \\
        --n-calls 80 --write

Note: scikit-optimize is not in the default dep group — install with
`uv pip install scikit-optimize` before running.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import structlog

from app.scripts.calibrate_weights import (
    evaluate_weights,
    load_dataset_metadata,
    render_weights_module,
)
from app.scripts.ground_truth import label_to_score, load_ground_truth
from app.services.scoring.weights import ScoreWeights

logger = structlog.get_logger("metaomix.calibration.bayesian")


def _objective(weights_5d: list[float], *, rows, metadata) -> float:
    if any(w < 0 for w in weights_5d):
        return 1e6
    if sum(weights_5d) > 1.0:
        return 1e6
    sixth = max(0.0, 1.0 - sum(weights_5d))
    weights = ScoreWeights(
        sample=weights_5d[0],
        metadata=weights_5d[1],
        underexploration=weights_5d[2],
        disease=weights_5d[3],
        data_type=weights_5d[4],
        recency=sixth,
    )
    if abs(weights.total() - 1.0) > 1e-6:
        return 1e6
    res = evaluate_weights(weights, rows=rows, metadata=metadata)
    return float(res.mse)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--metadata", required=True, type=Path)
    parser.add_argument("--ground-truth", required=True, type=Path)
    parser.add_argument("--n-calls", type=int, default=80)
    parser.add_argument(
        "--write",
        action="store_true",
        help="Write weights.py if the optimum beats the existing baseline",
    )
    args = parser.parse_args()

    try:
        from skopt import gp_minimize
        from skopt.space import Real
    except ImportError as exc:
        raise SystemExit(
            "scikit-optimize is required. Install with `uv pip install scikit-optimize`."
        ) from exc

    metadata = load_dataset_metadata(args.metadata)
    rows = [r for r in load_ground_truth(args.ground_truth) if label_to_score(r.consensus) is not None]

    space = [
        Real(0.05, 0.45, name=name)
        for name in ("sample", "metadata", "underexploration", "disease", "data_type")
    ]

    result = gp_minimize(
        lambda x: _objective(list(x), rows=rows, metadata=metadata),
        space,
        n_calls=args.n_calls,
        random_state=42,
    )
    weights_5d = list(result.x)
    sixth = max(0.0, 1.0 - sum(weights_5d))
    best = ScoreWeights(
        sample=weights_5d[0],
        metadata=weights_5d[1],
        underexploration=weights_5d[2],
        disease=weights_5d[3],
        data_type=weights_5d[4],
        recency=sixth,
    )
    final = evaluate_weights(best, rows=rows, metadata=metadata)
    logger.info(
        "bayesian_calibration_done",
        weights=best.as_dict(),
        mse=final.mse,
        rmse=final.rmse,
        pearson=final.pearson_r,
        spearman=final.spearman_r,
        n=final.n_evaluated,
    )

    if not args.write:
        print(f"MSE={final.mse:.3f} RMSE={final.rmse:.3f} weights={best.as_dict()}")
        return 0

    from app.services.scoring.weights import DEFAULT_WEIGHTS

    baseline = evaluate_weights(DEFAULT_WEIGHTS, rows=rows, metadata=metadata)
    if final.mse + 0.5 < baseline.mse:
        target = Path("apps/api/app/services/scoring/weights.py")
        target.write_text(render_weights_module(final), encoding="utf-8")
        print(f"Wrote new weights to {target} (mse {final.mse:.3f} vs baseline {baseline.mse:.3f})")
    else:
        print(
            f"No improvement over baseline (mse {final.mse:.3f} vs {baseline.mse:.3f}); not writing."
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
