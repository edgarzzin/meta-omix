from __future__ import annotations

import csv
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

Label = Literal["high", "moderate", "low"]
LABEL_TO_ORDINAL: dict[Label, int] = {"low": 0, "moderate": 1, "high": 2}


@dataclass(slots=True)
class GroundTruthRow:
    dataset_id: str
    label: Label
    rater_1: Label
    rater_2: Label
    rater_3: Label
    consensus: Label
    notes: str = ""


def parse_label(value: str) -> Label:
    norm = value.strip().lower()
    if norm not in LABEL_TO_ORDINAL:
        raise ValueError(f"Invalid label '{value}'. Expected high|moderate|low.")
    return norm  # type: ignore[return-value]


def load_ground_truth(path: str | Path) -> list[GroundTruthRow]:
    rows: list[GroundTruthRow] = []
    p = Path(path)
    with p.open("r", encoding="utf-8") as fh:
        reader = csv.reader(_strip_comments(fh))
        header = next(reader, None)
        if header is None:
            return []
        normalized = [h.strip().lower() for h in header]
        idx = {name: i for i, name in enumerate(normalized)}
        required = ("dataset_id", "label", "rater_1", "rater_2", "rater_3", "consensus")
        missing = [r for r in required if r not in idx]
        if missing:
            raise ValueError(f"ground_truth.csv missing columns: {missing}")
        notes_idx = idx.get("notes")
        for raw in reader:
            if not raw or all(not c.strip() for c in raw):
                continue
            rows.append(
                GroundTruthRow(
                    dataset_id=raw[idx["dataset_id"]].strip(),
                    label=parse_label(raw[idx["label"]]),
                    rater_1=parse_label(raw[idx["rater_1"]]),
                    rater_2=parse_label(raw[idx["rater_2"]]),
                    rater_3=parse_label(raw[idx["rater_3"]]),
                    consensus=parse_label(raw[idx["consensus"]]),
                    notes=raw[notes_idx].strip()
                    if notes_idx is not None and notes_idx < len(raw)
                    else "",
                )
            )
    return rows


def _strip_comments(fh):
    for line in fh:
        if line.lstrip().startswith("#"):
            continue
        yield line


def cohen_kappa(rater_a: list[Label], rater_b: list[Label]) -> float:
    """Compute Cohen's kappa coefficient for ordinal labels.

    Returns kappa in [-1, 1]. Higher = stronger agreement.
    """
    if len(rater_a) != len(rater_b):
        raise ValueError("Raters must have the same number of observations.")
    if not rater_a:
        return 0.0

    counts = Counter(zip(rater_a, rater_b, strict=True))
    n = float(len(rater_a))
    p_observed = sum(c for (a, b), c in counts.items() if a == b) / n

    marg_a = Counter(rater_a)
    marg_b = Counter(rater_b)
    p_expected = sum((marg_a[k] / n) * (marg_b[k] / n) for k in LABEL_TO_ORDINAL)

    if abs(1.0 - p_expected) < 1e-12:
        return 1.0 if p_observed == 1.0 else 0.0
    return (p_observed - p_expected) / (1.0 - p_expected)


@dataclass(slots=True)
class IRRSummary:
    n: int
    kappa_1_2: float
    kappa_1_3: float
    kappa_2_3: float
    consensus_distribution: dict[Label, int]


def compute_irr(rows: list[GroundTruthRow]) -> IRRSummary:
    if not rows:
        return IRRSummary(0, 0.0, 0.0, 0.0, {"low": 0, "moderate": 0, "high": 0})
    r1 = [r.rater_1 for r in rows]
    r2 = [r.rater_2 for r in rows]
    r3 = [r.rater_3 for r in rows]
    return IRRSummary(
        n=len(rows),
        kappa_1_2=cohen_kappa(r1, r2),
        kappa_1_3=cohen_kappa(r1, r3),
        kappa_2_3=cohen_kappa(r2, r3),
        consensus_distribution={
            "low": sum(1 for r in rows if r.consensus == "low"),
            "moderate": sum(1 for r in rows if r.consensus == "moderate"),
            "high": sum(1 for r in rows if r.consensus == "high"),
        },
    )


def label_to_score(label: Label) -> float:
    """Map a discrete label to a [0..100] target for regression objectives."""
    return {"low": 25.0, "moderate": 60.0, "high": 90.0}[label]


__all__ = [
    "GroundTruthRow",
    "IRRSummary",
    "Label",
    "cohen_kappa",
    "compute_irr",
    "label_to_score",
    "load_ground_truth",
]
