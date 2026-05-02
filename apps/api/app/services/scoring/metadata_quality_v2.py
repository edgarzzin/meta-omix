"""Metadata Quality Checklist v2.

10 weighted fields with a non-linear penalty curve. Replaces the v1
"required field count / 8" heuristic in `components.metadata_quality_score`
with a calibrated mapping documented in ADR-0002.

Design principles:

* Field weights sum to 1.0 so the raw score lives in [0, 1].
* Coverage is `presence × completeness`. Completeness for free-text fields
  is `min(len / target_len, 1.0)` so a 50-char summary contributes much
  less than a 600-char one.
* Penalty curve: `final = 100 * raw_score ^ 0.7`. The exponent < 1 amplifies
  the reward for going from 60% → 100% coverage, mirroring how reviewers
  perceive metadata completeness.
* Bonuses (group structure, ontology terms, raw-data link) sit on top of
  the base score, capped at 100.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

# 10 fields with weights and target completeness.
QUALITY_FIELDS: tuple[tuple[str, float, int | None], ...] = (
    ("disease", 0.14, None),
    ("organism", 0.11, None),
    ("tissue", 0.09, None),
    ("data_type", 0.13, None),
    ("platform", 0.07, None),
    ("year", 0.07, None),
    ("sample_count", 0.10, None),  # presence: > 0
    ("summary", 0.13, 600),  # completeness by length
    ("source_url", 0.08, None),
    ("ontology_terms", 0.08, None),
)


@dataclass(slots=True)
class QualityFieldResult:
    field: str
    weight: float
    coverage: float  # 0..1
    contribution: float  # weight × coverage × 100


@dataclass(slots=True)
class QualityResult:
    base_score: float  # 0..100
    bonuses: float
    penalty_factor: float
    final_score: float  # 0..100
    fields: list[QualityFieldResult]
    structural_bonuses: dict[str, float]


def _completeness(value: Any, target_len: int | None) -> float:
    if value is None:
        return 0.0
    if isinstance(value, (int, float)):
        return 1.0 if value > 0 else 0.0
    if isinstance(value, (list, tuple, set, dict)):
        return 1.0 if value else 0.0
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return 0.0
        if target_len is None:
            return 1.0
        return min(len(text) / float(target_len), 1.0)
    return 1.0


def compute_metadata_quality(meta: dict[str, Any]) -> QualityResult:
    """Compute the v2 metadata quality score for a dataset metadata dict."""
    fields_out: list[QualityFieldResult] = []
    raw_score = 0.0
    for field, weight, target_len in QUALITY_FIELDS:
        coverage = _completeness(meta.get(field), target_len)
        contribution = weight * coverage * 100.0
        fields_out.append(
            QualityFieldResult(
                field=field,
                weight=weight,
                coverage=coverage,
                contribution=contribution,
            )
        )
        raw_score += weight * coverage  # 0..1 sum

    # Penalty curve: exponent < 1 amplifies marginal returns at the top end.
    # raw_score is in [0,1]; raise to 0.7 then scale by 100.
    penalty_factor = raw_score**0.7
    base_score = penalty_factor * 100.0

    bonuses = 0.0
    structural: dict[str, float] = {}
    if meta.get("control_group") or meta.get("conditions") or meta.get("groups"):
        structural["group_structure"] = 4.0
        bonuses += 4.0
    if meta.get("raw_files_url"):
        structural["raw_files_link"] = 3.0
        bonuses += 3.0
    if meta.get("ontology_terms"):
        # ontology_terms is already weighted in the base score; this bonus
        # rewards having ≥3 distinct ontologies linked.
        terms = meta.get("ontology_terms")
        n = (
            len(terms)
            if isinstance(terms, (list, tuple, set))
            else len(terms.keys())
            if isinstance(terms, dict)
            else 0
        )
        if n >= 3:
            structural["multi_ontology"] = 3.0
            bonuses += 3.0

    final = min(100.0, base_score + bonuses)
    return QualityResult(
        base_score=base_score,
        bonuses=bonuses,
        penalty_factor=penalty_factor,
        final_score=final,
        fields=fields_out,
        structural_bonuses=structural,
    )
