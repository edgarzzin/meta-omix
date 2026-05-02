from __future__ import annotations

import time
from typing import TYPE_CHECKING

from sqlalchemy import and_, func, select

from app.ai.providers import EmbeddingRequest, provider_registry
from app.models.dataset import Dataset
from app.schemas.common import PageMeta
from app.schemas.dataset import DatasetListItem
from app.schemas.search import SearchFacet, SearchFacetValue, SearchQuery, SearchResponse

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession


def _to_list_item(d: Dataset) -> DatasetListItem:
    summary = (d.summary or "").strip()
    excerpt = (summary[:240] + "…") if len(summary) > 240 else summary or None
    return DatasetListItem(
        id=d.id,
        source=d.source,
        external_id=d.external_id,
        stable_id=d.stable_id,
        title=d.title,
        summary_excerpt=excerpt,
        organism=d.organism,
        disease=d.disease,
        disease_category=d.disease_category,
        tissue=d.tissue,
        data_type=d.data_type,
        year=d.year,
        sample_count=d.sample_count,
        citations_count=d.citations_count,
        opportunity_score=d.opportunity_score,
        difficulty_score=d.difficulty_score,
        why_interesting=d.why_interesting,
        tags=[t.tag for t in (d.tags or [])],
    )


class SearchService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def search(self, query: SearchQuery) -> SearchResponse:
        start = time.perf_counter()
        clauses = []
        used_semantic = False

        if query.q:
            ts = func.to_tsquery("metaomix_english", _ts_query(query.q))
            clauses.append(Dataset.search_vector.op("@@")(ts))

        if query.diseases:
            clauses.append(func.lower(Dataset.disease).in_([d.lower() for d in query.diseases]))
        if query.organisms:
            clauses.append(Dataset.organism.in_(query.organisms))
        if query.tissues:
            clauses.append(func.lower(Dataset.tissue).in_([t.lower() for t in query.tissues]))
        if query.data_types:
            clauses.append(Dataset.data_type.in_(query.data_types))
        if query.sources:
            clauses.append(Dataset.source.in_(query.sources))
        if query.samples:
            if query.samples.min is not None:
                clauses.append(Dataset.sample_count >= query.samples.min)
            if query.samples.max is not None:
                clauses.append(Dataset.sample_count <= query.samples.max)
        if query.year:
            if query.year.min is not None:
                clauses.append(Dataset.year >= query.year.min)
            if query.year.max is not None:
                clauses.append(Dataset.year <= query.year.max)
        if query.citations:
            if query.citations.min is not None:
                clauses.append(Dataset.citations_count >= query.citations.min)
            if query.citations.max is not None:
                clauses.append(Dataset.citations_count <= query.citations.max)
        if query.opportunity_score:
            if query.opportunity_score.min is not None:
                clauses.append(Dataset.opportunity_score >= query.opportunity_score.min)
            if query.opportunity_score.max is not None:
                clauses.append(Dataset.opportunity_score <= query.opportunity_score.max)
        if query.requires_raw is True:
            clauses.append(Dataset.raw_data_available.is_(True))

        where = and_(*clauses) if clauses else None

        sort_column = {
            "opportunity_score": Dataset.opportunity_score,
            "sample_count": Dataset.sample_count,
            "year": Dataset.year,
            "citations_count": Dataset.citations_count,
            "metadata_quality_score": Dataset.metadata_quality_score,
            "recency_score": Dataset.recency_score,
        }[query.sort_by]
        order = sort_column.desc() if query.sort_order == "desc" else sort_column.asc()

        if query.q and query.semantic:
            try:
                emb = await provider_registry.embed_with_fallback(
                    EmbeddingRequest(inputs=[query.q]),
                    preferred="local",
                )
                if emb.embeddings and len(emb.embeddings[0]) == 768:
                    distance = Dataset.embedding.cosine_distance(emb.embeddings[0])
                    base_stmt = select(Dataset, distance.label("distance")).where(
                        Dataset.embedding.is_not(None)
                    )
                    if where is not None:
                        base_stmt = base_stmt.where(where)
                    base_stmt = base_stmt.order_by("distance")
                    used_semantic = True
                else:
                    base_stmt = (
                        select(Dataset).where(where) if where is not None else select(Dataset)
                    )
                    base_stmt = base_stmt.order_by(order)
            except Exception:
                base_stmt = select(Dataset).where(where) if where is not None else select(Dataset)
                base_stmt = base_stmt.order_by(order)
        else:
            base_stmt = select(Dataset).where(where) if where is not None else select(Dataset)
            base_stmt = base_stmt.order_by(order)

        count_stmt = (
            select(func.count()).select_from(Dataset).where(where)
            if where is not None
            else select(func.count()).select_from(Dataset)
        )
        total = (await self.session.execute(count_stmt)).scalar_one()

        page_stmt = base_stmt.offset((query.page - 1) * query.page_size).limit(query.page_size)
        rows = (await self.session.execute(page_stmt)).all()
        if used_semantic:
            datasets = [r[0] for r in rows]
        else:
            datasets = list((await self.session.execute(page_stmt)).scalars().all())

        items = [_to_list_item(d) for d in datasets]
        facets = await self._build_facets(where=where)

        elapsed_ms = int((time.perf_counter() - start) * 1000)
        return SearchResponse(
            items=items,
            meta=PageMeta.build(page=query.page, page_size=query.page_size, total=int(total)),
            facets=facets,
            query=query,
            used_semantic=used_semantic,
            elapsed_ms=elapsed_ms,
        )

    async def _build_facets(self, *, where) -> list[SearchFacet]:
        facets: list[SearchFacet] = []
        for label, column in (
            ("organism", Dataset.organism),
            ("data_type", Dataset.data_type),
            ("disease_category", Dataset.disease_category),
            ("source", Dataset.source),
        ):
            stmt = (
                select(column, func.count().label("count"))
                .where(column.is_not(None))
                .group_by(column)
                .order_by(func.count().desc())
                .limit(20)
            )
            if where is not None:
                stmt = stmt.where(where)
            rows = (await self.session.execute(stmt)).all()
            facets.append(
                SearchFacet(
                    field=label,
                    values=[SearchFacetValue(value=str(r[0]), count=int(r[1])) for r in rows],
                )
            )
        return facets


def _ts_query(q: str) -> str:
    tokens = [t for t in q.replace(":", " ").split() if t]
    return " & ".join(t.replace("'", "''") + ":*" for t in tokens) if tokens else q
