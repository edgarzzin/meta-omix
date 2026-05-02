from __future__ import annotations

import argparse
import csv
import json
import math
from dataclasses import dataclass
from itertools import product
from pathlib import Path
from typing import Any

import structlog

from app.scripts.ground_truth import (
    GroundTruthRow,
    label_to_score,
    load_ground_truth,
)
from app.services.scoring.engine import OpportunityScoreEngine
from app.services.scoring.weights import ScoreWeights

logger = structlog.get_logger("metaomix.calibration")


@dataclass(slots=True)
class CalibrationResult:
    weights: ScoreWeights
    mse: float
    rmse: float
    pearson_r: float
    spearman_r: float
    n_evaluated: int
    excluded_no_metadata: int


def load_dataset_metadata(metadata_path: str | Path) -> dict[str, dict[str, Any]]:
    """Load dataset metadata fixture for offline calibration.

    Format: CSV with columns:
        dataset_id, sample_count, citations_count, papers_derived_count,
        disease, disease_category, data_type, year, summary_length,
        organism, tissue, platform, control_group
    """
    out: dict[str, dict[str, Any]] = {}
    p = Path(metadata_path)
    with p.open("r", encoding="utf-8") as fh:
        reader = csv.DictReader(_strip_comments(fh))
        for row in reader:
            ds_id = (row.get("dataset_id") or "").strip()
            if not ds_id:
                continue
            out[ds_id] = {
                "sample_count": _to_int(row.get("sample_count")),
                "citations_count": _to_int(row.get("citations_count")),
                "papers_derived_count": _to_int(row.get("papers_derived_count")),
                "disease": (row.get("disease") or "").strip() or None,
                "disease_category": (row.get("disease_category") or "").strip() or None,
                "data_type": (row.get("data_type") or "").strip() or None,
                "year": _to_int(row.get("year")) or None,
                "summary": "x" * _to_int(row.get("summary_length")),
                "organism": (row.get("organism") or "").strip() or None,
                "tissue": (row.get("tissue") or "").strip() or None,
                "platform": (row.get("platform") or "").strip() or None,
                "control_group": _to_bool(row.get("control_group")),
            }
    return out


def _strip_comments(fh):
    for line in fh:
        if line.lstrip().startswith("#"):
            continue
        yield line


def _to_int(value: str | None) -> int:
    if value is None or not value.strip():
        return 0
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return 0


def _to_bool(value: str | None) -> bool:
    if value is None:
        return False
    return value.strip().lower() in ("1", "true", "t", "yes", "y")


MIN_WEIGHT = 0.05


def _grid_iterate(step: float = 0.05, min_weight: float = MIN_WEIGHT):
    """Generate weight tuples that sum to 1.0 over a regular grid.

    Constraint: every component has weight ≥ `min_weight`. This keeps the
    calibration from zeroing out semantically meaningful components (e.g.
    disease relevance) just because the bootstrap heuristic happened to
    correlate strongly with sample size.
    """
    levels = [
        round(i * step, 4) for i in range(int(1.0 / step) + 1) if round(i * step, 4) >= min_weight
    ]
    for s, m, u, d in product(levels, repeat=4):
        if s + m + u + d > 1.0 - 2 * min_weight + 1e-9:
            continue
        for t in levels:
            if s + m + u + d + t > 1.0 - min_weight + 1e-9:
                continue
            r = round(1.0 - s - m - u - d - t, 4)
            if r < min_weight - 1e-9 or r > 1:
                continue
            if abs(s + m + u + d + t + r - 1.0) > 1e-6:
                continue
            yield ScoreWeights(
                sample=s,
                metadata=m,
                underexploration=u,
                disease=d,
                data_type=t,
                recency=r,
            )


def _pearson(xs: list[float], ys: list[float]) -> float:
    n = len(xs)
    if n < 2:
        return 0.0
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n
    num = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys, strict=True))
    den_x = math.sqrt(sum((x - mean_x) ** 2 for x in xs))
    den_y = math.sqrt(sum((y - mean_y) ** 2 for y in ys))
    if den_x == 0 or den_y == 0:
        return 0.0
    return num / (den_x * den_y)


def _spearman(xs: list[float], ys: list[float]) -> float:
    def _ranks(values: list[float]) -> list[float]:
        sorted_pairs = sorted(enumerate(values), key=lambda x: x[1])
        ranks = [0.0] * len(values)
        i = 0
        while i < len(sorted_pairs):
            j = i
            while j + 1 < len(sorted_pairs) and sorted_pairs[j + 1][1] == sorted_pairs[i][1]:
                j += 1
            avg_rank = (i + j) / 2 + 1
            for k in range(i, j + 1):
                ranks[sorted_pairs[k][0]] = avg_rank
            i = j + 1
        return ranks

    return _pearson(_ranks(xs), _ranks(ys))


PRIOR_WEIGHTS = {
    "sample": 0.25,
    "metadata": 0.25,
    "underexploration": 0.20,
    "disease": 0.15,
    "data_type": 0.10,
    "recency": 0.05,
}
PRIOR_LAMBDA = 5_000.0


def evaluate_weights(
    weights: ScoreWeights,
    *,
    rows: list[GroundTruthRow],
    metadata: dict[str, dict[str, Any]],
    prior_lambda: float = PRIOR_LAMBDA,
) -> CalibrationResult:
    engine = OpportunityScoreEngine(weights=weights)
    predicted: list[float] = []
    actual: list[float] = []
    excluded = 0
    for row in rows:
        meta = metadata.get(row.dataset_id)
        if meta is None:
            excluded += 1
            continue
        result = engine.compute_from_metadata(meta)
        predicted.append(result.final_score)
        actual.append(label_to_score(row.consensus))
    n = len(predicted)
    if n == 0:
        return CalibrationResult(weights, math.inf, math.inf, 0.0, 0.0, 0, excluded)
    data_mse = sum((p - a) ** 2 for p, a in zip(predicted, actual, strict=True)) / n
    weight_dict = weights.as_dict()
    prior_penalty = sum((weight_dict[k] - PRIOR_WEIGHTS[k]) ** 2 for k in PRIOR_WEIGHTS)
    regularized_mse = data_mse + prior_lambda * prior_penalty
    rmse = math.sqrt(data_mse)
    return CalibrationResult(
        weights=weights,
        mse=regularized_mse,
        rmse=rmse,
        pearson_r=_pearson(predicted, actual),
        spearman_r=_spearman(predicted, actual),
        n_evaluated=n,
        excluded_no_metadata=excluded,
    )


def grid_search(
    rows: list[GroundTruthRow],
    metadata: dict[str, dict[str, Any]],
    *,
    step: float = 0.05,
) -> tuple[CalibrationResult, list[CalibrationResult]]:
    best: CalibrationResult | None = None
    history: list[CalibrationResult] = []
    for w in _grid_iterate(step=step):
        res = evaluate_weights(w, rows=rows, metadata=metadata)
        history.append(res)
        if best is None or res.mse < best.mse:
            best = res
    assert best is not None, "grid_search produced no candidates"
    return best, history


def render_weights_module(result: CalibrationResult) -> str:
    weights = result.weights
    return (
        '"""Auto-generated by app.scripts.calibrate_weights.\n'
        f"\nFit MSE: {result.mse:.3f} (RMSE {result.rmse:.3f}). "
        f"Pearson r={result.pearson_r:.3f}, Spearman r={result.spearman_r:.3f}.\n"
        f"N evaluated: {result.n_evaluated}, excluded: {result.excluded_no_metadata}.\n"
        '"""\n'
        "from __future__ import annotations\n\n"
        "from dataclasses import dataclass\n\n\n"
        "@dataclass(frozen=True, slots=True)\n"
        "class ScoreWeights:\n"
        f"    sample: float = {weights.sample:.4f}\n"
        f"    metadata: float = {weights.metadata:.4f}\n"
        f"    underexploration: float = {weights.underexploration:.4f}\n"
        f"    disease: float = {weights.disease:.4f}\n"
        f"    data_type: float = {weights.data_type:.4f}\n"
        f"    recency: float = {weights.recency:.4f}\n\n"
        "    def total(self) -> float:\n"
        "        return (\n"
        "            self.sample\n"
        "            + self.metadata\n"
        "            + self.underexploration\n"
        "            + self.disease\n"
        "            + self.data_type\n"
        "            + self.recency\n"
        "        )\n\n"
        "    def as_dict(self) -> dict[str, float]:\n"
        "        return {\n"
        '            "sample": self.sample,\n'
        '            "metadata": self.metadata,\n'
        '            "underexploration": self.underexploration,\n'
        '            "disease": self.disease,\n'
        '            "data_type": self.data_type,\n'
        '            "recency": self.recency,\n'
        "        }\n\n"
        "    def validate(self) -> None:\n"
        "        total = self.total()\n"
        "        if abs(total - 1.0) > 1e-6:\n"
        '            raise ValueError(f"Weights must sum to 1.0, got {total}.")\n\n\n'
        "DEFAULT_WEIGHTS = ScoreWeights()\n"
        "DEFAULT_WEIGHTS.validate()\n"
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Grid-search optimal scoring weights against ground-truth labels."
    )
    parser.add_argument(
        "--ground-truth",
        type=Path,
        default=Path("data/ground_truth.csv"),
        help="Path to data/ground_truth.csv",
    )
    parser.add_argument(
        "--metadata",
        type=Path,
        default=Path("data/dataset_metadata.csv"),
        help="Path to dataset metadata fixture (CSV).",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("apps/api/app/services/scoring/weights.py"),
        help="Where to write the regenerated weights.py.",
    )
    parser.add_argument(
        "--report",
        type=Path,
        default=Path("data/calibration_report.json"),
        help="Where to write the calibration metrics JSON.",
    )
    parser.add_argument(
        "--step",
        type=float,
        default=0.05,
        help="Grid step (smaller = finer but slower).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Compute the best weights but do not overwrite weights.py.",
    )
    args = parser.parse_args()

    rows = load_ground_truth(args.ground_truth)
    metadata = load_dataset_metadata(args.metadata)
    best, history = grid_search(rows, metadata, step=args.step)

    report = {
        "best": {
            "weights": best.weights.as_dict(),
            "mse": best.mse,
            "rmse": best.rmse,
            "pearson_r": best.pearson_r,
            "spearman_r": best.spearman_r,
            "n_evaluated": best.n_evaluated,
            "excluded_no_metadata": best.excluded_no_metadata,
        },
        "candidates_evaluated": len(history),
        "step": args.step,
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2))
    logger.info(
        "calibration_complete",
        mse=best.mse,
        rmse=best.rmse,
        pearson=best.pearson_r,
        spearman=best.spearman_r,
        n=best.n_evaluated,
    )

    if args.dry_run:
        return 0

    rendered = render_weights_module(best)
    args.output.write_text(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
