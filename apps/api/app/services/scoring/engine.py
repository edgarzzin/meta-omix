from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import TYPE_CHECKING, Any

from app.services.scoring.components import (
    Component,
    data_type_score,
    disease_relevance_score,
    metadata_quality_score,
    recency_score,
    sample_score,
    underexploration_score,
)
from app.services.scoring.weights import DEFAULT_WEIGHTS, ScoreWeights

if TYPE_CHECKING:
    from app.models.dataset import Dataset


@dataclass(slots=True)
class ScoreResult:
    sample: Component
    metadata: Component
    underexploration: Component
    disease: Component
    data_type: Component
    recency: Component
    final_score: float
    weights: ScoreWeights
    formula_version: str = "v1.0.0"
    explanation: str = ""
    components_dict: dict[str, dict[str, Any]] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        return {
            "sample_score": self.sample.normalized_score,
            "metadata_quality_score": self.metadata.normalized_score,
            "underexploration_score": self.underexploration.normalized_score,
            "disease_relevance_score": self.disease.normalized_score,
            "data_type_score": self.data_type.normalized_score,
            "recency_score": self.recency.normalized_score,
            "final_score": self.final_score,
            "weights": self.weights.as_dict(),
            "components": self.components_dict,
            "formula_version": self.formula_version,
            "explanation": self.explanation,
        }


class OpportunityScoreEngine:
    def __init__(self, *, weights: ScoreWeights | None = None) -> None:
        self.weights = weights or DEFAULT_WEIGHTS
        self.weights.validate()

    def compute_from_metadata(self, meta: dict[str, Any]) -> ScoreResult:
        now = datetime.now(UTC)

        sc = sample_score(int(meta.get("sample_count") or 0))
        mc = metadata_quality_score(meta)
        uc = underexploration_score(
            citations_count=int(meta.get("citations_count") or 0),
            papers_derived_count=int(meta.get("papers_derived_count") or 0),
            year=meta.get("year"),
            sample_count=int(meta.get("sample_count") or 0),
            now=now,
        )
        dc = disease_relevance_score(meta.get("disease"), category=meta.get("disease_category"))
        tc = data_type_score(meta.get("data_type"))
        rc = recency_score(meta.get("year"), now=now)

        w = self.weights
        final = (
            w.sample * sc.normalized_score
            + w.metadata * mc.normalized_score
            + w.underexploration * uc.normalized_score
            + w.disease * dc.normalized_score
            + w.data_type * tc.normalized_score
            + w.recency * rc.normalized_score
        )
        final = max(0.0, min(100.0, final))

        components = {
            "sample": _component_dict(sc, w.sample),
            "metadata": _component_dict(mc, w.metadata),
            "underexploration": _component_dict(uc, w.underexploration),
            "disease": _component_dict(dc, w.disease),
            "data_type": _component_dict(tc, w.data_type),
            "recency": _component_dict(rc, w.recency),
        }

        explanation = self._explain(
            final=final,
            sample=sc,
            metadata=mc,
            underexploration=uc,
            disease=dc,
            data_type=tc,
            recency=rc,
        )

        return ScoreResult(
            sample=sc,
            metadata=mc,
            underexploration=uc,
            disease=dc,
            data_type=tc,
            recency=rc,
            final_score=final,
            weights=w,
            explanation=explanation,
            components_dict=components,
        )

    def compute_for_dataset(self, dataset: Dataset) -> ScoreResult:
        merged: dict[str, Any] = {
            "sample_count": dataset.sample_count,
            "citations_count": dataset.citations_count,
            "papers_derived_count": dataset.papers_derived_count,
            "disease": dataset.disease,
            "disease_category": dataset.disease_category,
            "tissue": dataset.tissue,
            "data_type": dataset.data_type,
            "platform": dataset.platform,
            "year": dataset.year,
            "summary": dataset.summary,
            "organism": dataset.organism,
            "source_url": dataset.source_url,
            "raw_files_url": dataset.raw_files_url,
        }
        merged.update(dataset.metadata_normalized or {})
        return self.compute_from_metadata(merged)

    @staticmethod
    def _explain(
        *,
        final: float,
        sample: Component,
        metadata: Component,
        underexploration: Component,
        disease: Component,
        data_type: Component,
        recency: Component,
    ) -> str:
        band = (
            "high opportunity"
            if final >= 75
            else "moderate opportunity"
            if final >= 50
            else "low opportunity"
        )
        lines = [
            f"Final score: {final:.1f} ({band}).",
            f"- Sample size: {sample.normalized_score:.0f} — {sample.rationale}",
            f"- Metadata quality: {metadata.normalized_score:.0f} — {metadata.rationale}",
            f"- Underexploration: {underexploration.normalized_score:.0f} — {underexploration.rationale}",
            f"- Disease relevance: {disease.normalized_score:.0f} — {disease.rationale}",
            f"- Data type: {data_type.normalized_score:.0f} — {data_type.rationale}",
            f"- Recency: {recency.normalized_score:.0f} — {recency.rationale}",
        ]
        return "\n".join(lines)


def _component_dict(c: Component, weight: float) -> dict[str, Any]:
    return {
        "raw_value": c.raw_value,
        "normalized_score": c.normalized_score,
        "weight": weight,
        "weighted_contribution": c.normalized_score * weight,
        "rationale": c.rationale,
    }
