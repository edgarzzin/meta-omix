from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime
from typing import Any

DATA_TYPE_TIER = {
    "scRNA-seq": 95.0,
    "single-cell": 95.0,
    "RNA-seq": 88.0,
    "rna-seq": 88.0,
    "ChIP-seq": 78.0,
    "ATAC-seq": 80.0,
    "microbiome": 82.0,
    "metagenomics": 78.0,
    "proteomics": 70.0,
    "metabolomics": 60.0,
    "microarray": 55.0,
    "imaging": 72.0,
    "clinical": 65.0,
    "other": 50.0,
}

DISEASE_RELEVANCE_TIER = {
    "cancer": 95.0,
    "neoplasm": 95.0,
    "alzheimer": 92.0,
    "parkinson": 90.0,
    "depression": 85.0,
    "schizophrenia": 82.0,
    "autism": 82.0,
    "diabetes": 88.0,
    "obesity": 80.0,
    "lupus": 82.0,
    "rheumatoid": 82.0,
    "multiple sclerosis": 82.0,
    "cardiovascular": 88.0,
    "infectious": 78.0,
    "infection": 78.0,
    "rare": 75.0,
    "aging": 80.0,
    "inflammation": 70.0,
    "antimicrobial resistance": 88.0,
}

METADATA_FIELDS_REQUIRED = (
    "disease",
    "organism",
    "tissue",
    "data_type",
    "sample_count",
    "platform",
    "year",
    "summary",
)
METADATA_FIELDS_BONUS = (
    "age",
    "sex",
    "treatment",
    "condition",
    "cell_type",
    "control_group",
)


@dataclass(slots=True)
class Component:
    raw_value: float
    normalized_score: float
    rationale: str

    def clamp(self) -> Component:
        self.normalized_score = max(0.0, min(100.0, self.normalized_score))
        return self


def sample_score(sample_count: int) -> Component:
    if sample_count <= 0:
        return Component(raw_value=0.0, normalized_score=0.0, rationale="No samples available.")
    if sample_count >= 500:
        score = 100.0
        why = f"Very large dataset ({sample_count} samples)."
    elif sample_count >= 200:
        score = 85.0 + (sample_count - 200) / 300 * 15.0
        why = f"Large dataset ({sample_count} samples)."
    elif sample_count >= 50:
        score = 60.0 + (sample_count - 50) / 150 * 25.0
        why = f"Moderate dataset size ({sample_count} samples)."
    elif sample_count >= 11:
        score = 30.0 + (sample_count - 11) / 39 * 30.0
        why = f"Small dataset ({sample_count} samples)."
    else:
        score = sample_count / 11 * 30.0
        why = f"Very small dataset ({sample_count} samples)."
    return Component(raw_value=float(sample_count), normalized_score=score, rationale=why).clamp()


def metadata_quality_score(metadata: dict[str, Any]) -> Component:
    """Metadata Quality Checklist v2.

    Delegates to `scoring.metadata_quality_v2.compute_metadata_quality` which
    implements the 10-field weighted model with a non-linear penalty curve
    documented in `docs/adr/0002-metadata-quality-v2.md`.
    """
    from app.services.scoring.metadata_quality_v2 import compute_metadata_quality

    quality = compute_metadata_quality(metadata)
    covered = [f for f in quality.fields if f.coverage >= 0.5]
    rationale_parts: list[str] = [
        f"{len(covered)}/{len(quality.fields)} fields covered (≥50%)"
    ]
    if quality.structural_bonuses:
        rationale_parts.append(
            "bonus: " + ", ".join(quality.structural_bonuses.keys())
        )
    summary_field = next((f for f in quality.fields if f.field == "summary"), None)
    if summary_field is not None and summary_field.coverage < 0.5:
        rationale_parts.append("summary is short or missing")
    raw_value = sum(1.0 for f in quality.fields if f.coverage > 0.0)
    return Component(
        raw_value=float(raw_value),
        normalized_score=quality.final_score,
        rationale="; ".join(rationale_parts) + ".",
    ).clamp()


def underexploration_score(
    *,
    citations_count: int,
    papers_derived_count: int,
    year: int | None,
    sample_count: int,
    now: datetime | None = None,
) -> Component:
    now = now or datetime.utcnow()
    age_years = max(0, now.year - (year or now.year))

    if citations_count <= 1:
        cit_score = 100.0
    elif citations_count <= 5:
        cit_score = 80.0
    elif citations_count <= 15:
        cit_score = 55.0
    elif citations_count <= 40:
        cit_score = 30.0
    else:
        cit_score = max(10.0, 30.0 - (citations_count - 40) * 0.4)

    if papers_derived_count == 0:
        derived_score = 100.0
    elif papers_derived_count <= 2:
        derived_score = 80.0
    elif papers_derived_count <= 5:
        derived_score = 55.0
    else:
        derived_score = max(10.0, 55.0 - (papers_derived_count - 5) * 5.0)

    age_factor = min(age_years / 10.0, 1.0)

    expected_attention = math.log1p(sample_count) * (1 + age_factor)
    actual_attention = math.log1p(citations_count + papers_derived_count)
    gap = max(0.0, expected_attention - actual_attention)
    gap_score = min(100.0, gap * 25.0)

    score = 0.45 * cit_score + 0.35 * derived_score + 0.20 * gap_score
    rationale = (
        f"{citations_count} citation(s), {papers_derived_count} derived paper(s); "
        f"dataset age ~{age_years}y; attention gap ~{gap:.2f}."
    )
    return Component(
        raw_value=float(citations_count + papers_derived_count),
        normalized_score=score,
        rationale=rationale,
    ).clamp()


def disease_relevance_score(disease: str | None, *, category: str | None = None) -> Component:
    if not disease:
        return Component(raw_value=0.0, normalized_score=40.0, rationale="No disease specified.")
    haystack = (disease or "").lower() + " " + (category or "").lower()
    best = 0.0
    matched: str | None = None
    for keyword, value in DISEASE_RELEVANCE_TIER.items():
        if keyword in haystack and value > best:
            best = value
            matched = keyword
    if matched is None:
        return Component(
            raw_value=0.0,
            normalized_score=55.0,
            rationale=f"Disease '{disease}' not in priority tiers; default mid relevance.",
        )
    return Component(
        raw_value=best,
        normalized_score=best,
        rationale=f"Matched priority area '{matched}'.",
    ).clamp()


def data_type_score(data_type: str | None) -> Component:
    if not data_type:
        return Component(raw_value=0.0, normalized_score=50.0, rationale="Unknown data type.")
    key = data_type.strip()
    score = DATA_TYPE_TIER.get(key)
    if score is None:
        for k, v in DATA_TYPE_TIER.items():
            if k.lower() in key.lower():
                score = v
                break
    if score is None:
        score = 50.0
    return Component(
        raw_value=score, normalized_score=score, rationale=f"Data type '{key}' tier."
    ).clamp()


def recency_score(year: int | None, *, now: datetime | None = None) -> Component:
    now = now or datetime.utcnow()
    if year is None:
        return Component(raw_value=0.0, normalized_score=50.0, rationale="Year unknown.")
    age = now.year - year
    if age <= 1:
        return Component(raw_value=age, normalized_score=85.0, rationale="Very recent dataset.")
    if age <= 3:
        return Component(
            raw_value=age, normalized_score=92.0, rationale="Recent + likely modern technology."
        )
    if age <= 7:
        return Component(
            raw_value=age, normalized_score=80.0, rationale="Mature dataset with potential reuse."
        )
    if age <= 15:
        return Component(
            raw_value=age,
            normalized_score=70.0,
            rationale="Older dataset; potentially neglected goldmine.",
        )
    return Component(
        raw_value=age,
        normalized_score=55.0,
        rationale="Very old; may have outdated technology.",
    ).clamp()
