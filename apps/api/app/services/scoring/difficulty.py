from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.services.scoring.components import Component

DIFFICULTY_TIERS_GIB = (
    (1.0, 10.0),
    (10.0, 25.0),
    (50.0, 50.0),
    (200.0, 75.0),
    (1000.0, 95.0),
)

PROCESSED_AVAILABILITY_BONUS = 30.0
RAW_ONLY_PENALTY = 35.0
GROUPED_DESIGN_BONUS = 15.0
NO_GROUPS_PENALTY = 25.0
BATCH_EFFECT_PENALTY = 20.0

TECHNOLOGY_DIFFICULTY = {
    "scRNA-seq": 75.0,
    "single-cell": 75.0,
    "spatial-transcriptomics": 80.0,
    "RNA-seq": 45.0,
    "rna-seq": 45.0,
    "ChIP-seq": 60.0,
    "ATAC-seq": 60.0,
    "microbiome": 50.0,
    "metagenomics": 65.0,
    "WGS": 70.0,
    "WES": 55.0,
    "proteomics": 55.0,
    "metabolomics": 50.0,
    "microarray": 25.0,
    "imaging": 60.0,
    "clinical": 30.0,
    "other": 50.0,
}


@dataclass(slots=True)
class DifficultyResult:
    score: float
    component_size: Component
    component_availability: Component
    component_design: Component
    component_batch: Component
    component_technology: Component
    rationale: str


def _size_component(size_gib: float) -> Component:
    if size_gib <= 0:
        return Component(
            raw_value=0.0,
            normalized_score=20.0,
            rationale="Unknown raw size; assumed easy.",
        )
    score = 0.0
    matched_tier = ""
    for limit, value in DIFFICULTY_TIERS_GIB:
        if size_gib <= limit:
            score = value
            matched_tier = f"≤ {limit:g} GiB"
            break
    else:
        score = 100.0
        matched_tier = "> 1 TiB"
    return Component(
        raw_value=size_gib,
        normalized_score=score,
        rationale=f"Raw data size ~{size_gib:.1f} GiB ({matched_tier}).",
    )


def _availability_component(
    *,
    raw_data_available: bool,
    processed_data_available: bool,
) -> Component:
    if processed_data_available:
        return Component(
            raw_value=0.0,
            normalized_score=max(0.0, 50.0 - PROCESSED_AVAILABILITY_BONUS),
            rationale="Processed counts/matrices are published; reanalysis can skip alignment.",
        )
    if raw_data_available:
        return Component(
            raw_value=1.0,
            normalized_score=50.0 + RAW_ONLY_PENALTY * 0.5,
            rationale="Only raw FASTQ/files; full reprocessing required.",
        )
    return Component(
        raw_value=2.0,
        normalized_score=85.0,
        rationale="No raw or processed data flagged as available.",
    )


def _design_component(meta: dict[str, Any]) -> Component:
    has_groups = bool(meta.get("control_group") or meta.get("conditions") or meta.get("groups"))
    if has_groups:
        return Component(
            raw_value=1.0,
            normalized_score=max(0.0, 50.0 - GROUPED_DESIGN_BONUS),
            rationale="Control/treatment groups declared in metadata.",
        )
    return Component(
        raw_value=0.0,
        normalized_score=50.0 + NO_GROUPS_PENALTY,
        rationale="No clear control/condition groups; reanalysis design must be inferred.",
    )


def _batch_component(meta: dict[str, Any]) -> Component:
    has_batch = bool(meta.get("batch") or meta.get("batches"))
    multi_platform = "," in (meta.get("platform") or "")
    if has_batch or multi_platform:
        return Component(
            raw_value=1.0,
            normalized_score=50.0 + BATCH_EFFECT_PENALTY,
            rationale="Batch effects likely present (multi-platform or declared batches).",
        )
    return Component(
        raw_value=0.0,
        normalized_score=40.0,
        rationale="No obvious batch effect markers in metadata.",
    )


def _technology_component(data_type: str | None) -> Component:
    if not data_type:
        return Component(
            raw_value=0.0,
            normalized_score=50.0,
            rationale="Unknown technology; assumed moderate difficulty.",
        )
    score = TECHNOLOGY_DIFFICULTY.get(data_type)
    if score is None:
        for k, v in TECHNOLOGY_DIFFICULTY.items():
            if k.lower() in data_type.lower():
                score = v
                break
    if score is None:
        score = 50.0
    return Component(
        raw_value=score,
        normalized_score=score,
        rationale=f"Technology '{data_type}' difficulty tier.",
    )


def difficulty_score(meta: dict[str, Any]) -> DifficultyResult:
    """Compute the Reanalysis Difficulty Score (0..100, higher = harder).

    Components (each in [0..100], averaged):
      - Size of raw data
      - Availability of processed data (lower difficulty if present)
      - Group definition (lower difficulty if explicit)
      - Batch effects (higher difficulty if multi-platform / declared batches)
      - Technology tier (single-cell/spatial > bulk > microarray)

    Scope: separate from `opportunity_score`. Used as a *signal* to surface to
    researchers, not as part of the opportunity weighting.
    """
    size_gib = float(meta.get("raw_size_gib") or meta.get("total_bases", 0) / 1e9 or 0.0)
    size = _size_component(size_gib)
    availability = _availability_component(
        raw_data_available=bool(meta.get("raw_data_available")),
        processed_data_available=bool(meta.get("processed_data_available")),
    )
    design = _design_component(meta)
    batch = _batch_component(meta)
    tech = _technology_component(meta.get("data_type"))

    weights = (0.20, 0.25, 0.20, 0.15, 0.20)
    score = (
        weights[0] * size.normalized_score
        + weights[1] * availability.normalized_score
        + weights[2] * design.normalized_score
        + weights[3] * batch.normalized_score
        + weights[4] * tech.normalized_score
    )
    score = max(0.0, min(100.0, score))

    band = "easy" if score < 40 else "moderate" if score < 70 else "hard"
    rationale = (
        f"Reanalysis difficulty: {score:.0f} ({band}). "
        f"Driven by {tech.rationale.lower()} {availability.rationale.lower()}"
    )
    return DifficultyResult(
        score=score,
        component_size=size,
        component_availability=availability,
        component_design=design,
        component_batch=batch,
        component_technology=tech,
        rationale=rationale,
    )


def difficulty_for_dataset(dataset) -> DifficultyResult:
    raw_size_gib = 0.0
    total_bases = 0
    metadata = dataset.metadata_normalized or {}
    metadata_raw = dataset.metadata_raw or {}
    if "total_bases" in metadata_raw:
        try:
            total_bases = int(metadata_raw["total_bases"])
        except (TypeError, ValueError):
            total_bases = 0
    if total_bases:
        raw_size_gib = total_bases / 1e9
    elif metadata.get("size_bytes"):
        try:
            raw_size_gib = float(metadata["size_bytes"]) / 1e9
        except (TypeError, ValueError):
            raw_size_gib = 0.0
    elif metadata_raw.get("size_bytes"):
        try:
            raw_size_gib = float(metadata_raw["size_bytes"]) / 1e9
        except (TypeError, ValueError):
            raw_size_gib = 0.0

    payload: dict[str, Any] = {
        "raw_size_gib": raw_size_gib,
        "raw_data_available": bool(dataset.raw_data_available),
        "processed_data_available": bool(dataset.processed_data_available),
        "control_group": metadata.get("control_group"),
        "conditions": metadata.get("conditions"),
        "groups": metadata.get("groups"),
        "platform": dataset.platform,
        "batch": metadata.get("batch") or metadata_raw.get("batch"),
        "batches": metadata.get("batches") or metadata_raw.get("batches"),
        "data_type": dataset.data_type,
    }
    return difficulty_score(payload)


__all__ = [
    "DifficultyResult",
    "difficulty_for_dataset",
    "difficulty_score",
]
