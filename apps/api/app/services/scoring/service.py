from __future__ import annotations

from typing import TYPE_CHECKING

import structlog
from sqlalchemy import select

from app.models.dataset import Dataset
from app.models.score import ScoreBreakdown
from app.services.scoring.difficulty import difficulty_for_dataset
from app.services.scoring.engine import OpportunityScoreEngine, ScoreResult

if TYPE_CHECKING:
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

logger = structlog.get_logger("metaomix.scoring")


class ScoringService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.engine = OpportunityScoreEngine()

    async def score_dataset(self, dataset: Dataset) -> ScoreResult:
        result = self.engine.compute_for_dataset(dataset)
        dataset.sample_score = result.sample.normalized_score
        dataset.metadata_quality_score = result.metadata.normalized_score
        dataset.underexploration_score = result.underexploration.normalized_score
        dataset.disease_relevance_score = result.disease.normalized_score
        dataset.data_type_score = result.data_type.normalized_score
        dataset.recency_score = result.recency.normalized_score
        dataset.opportunity_score = result.final_score
        dataset.score_explanation = result.explanation
        difficulty = difficulty_for_dataset(dataset)
        dataset.difficulty_score = difficulty.score

        breakdown = ScoreBreakdown(
            dataset_id=dataset.id,
            sample_score=result.sample.normalized_score,
            metadata_quality_score=result.metadata.normalized_score,
            underexploration_score=result.underexploration.normalized_score,
            disease_relevance_score=result.disease.normalized_score,
            data_type_score=result.data_type.normalized_score,
            recency_score=result.recency.normalized_score,
            final_score=result.final_score,
            weights=result.weights.as_dict(),
            components=result.components_dict,
            explanation=result.explanation,
            formula_version=result.formula_version,
        )
        self.session.add(breakdown)
        await self.session.flush()
        return result

    async def score_by_id(self, dataset_id: UUID) -> ScoreResult:
        stmt = select(Dataset).where(Dataset.id == dataset_id)
        result = await self.session.execute(stmt)
        dataset = result.scalars().one()
        return await self.score_dataset(dataset)

    async def rescore_all(self, *, batch_size: int = 200) -> int:
        total = 0
        offset = 0
        while True:
            stmt = select(Dataset).order_by(Dataset.created_at).offset(offset).limit(batch_size)
            chunk = list((await self.session.execute(stmt)).scalars().all())
            if not chunk:
                break
            for ds in chunk:
                await self.score_dataset(ds)
                total += 1
            await self.session.commit()
            offset += batch_size
        return total
