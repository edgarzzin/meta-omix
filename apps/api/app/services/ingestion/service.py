from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

import structlog
from sqlalchemy import select

from app.models.dataset import Dataset
from app.models.paper import Paper
from app.services.ingestion.circuit_breaker import (
    CircuitOpenError,
    breaker_registry,
)
from app.services.ingestion.ena import ENAClient, ENARecord
from app.services.ingestion.expression_atlas import (
    ExpressionAtlasClient,
    ExpressionAtlasRecord,
)
from app.services.ingestion.geo import GEOClient, GEORecord
from app.services.ingestion.hca import HCADataPortalClient, HCARecord
from app.services.ingestion.icite import ICiteClient
from app.services.ingestion.normalize import (
    detect_data_type,
    detect_disease_category,
    normalize_metadata,
    normalize_organism,
)
from app.services.ingestion.open_targets import OpenTargetsClient, OpenTargetsDisease
from app.services.ingestion.pubmed import PubMedClient
from app.services.ingestion.sra import SRAClient, SRARecord
from app.services.ingestion.zenodo import ZenodoClient, ZenodoRecord
from app.services.scoring.service import ScoringService

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

logger = structlog.get_logger("metaomix.ingestion.service")


class IngestionService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def ingest_geo_term(
        self,
        term: str,
        *,
        max_results: int = 100,
        score: bool = True,
    ) -> list[Dataset]:
        breaker = await breaker_registry.get("geo")
        await breaker.before()
        geo = GEOClient()
        pubmed = PubMedClient()
        icite = ICiteClient()
        try:
            try:
                records = await geo.fetch_term(term, max_results=max_results)
            except Exception:
                await breaker.record_failure()
                raise
            await breaker.record_success()
            logger.info("geo_records_fetched", term=term, count=len(records))

            papers = await self._enrich_papers_from_pmids(
                pmid_collector=lambda: {pid for r in records for pid in r.pubmed_ids},
                pubmed=pubmed,
                icite=icite,
            )

            datasets: list[Dataset] = []
            scoring = ScoringService(self.session)
            for record in records:
                ds = await self._upsert_geo_dataset(record, papers)
                datasets.append(ds)
                if score:
                    await scoring.score_dataset(ds)

            await self.session.commit()
            return datasets
        finally:
            await geo.close()
            await pubmed.close()
            await icite.close()

    async def ingest_sra_term(
        self,
        term: str,
        *,
        max_results: int = 100,
        score: bool = True,
    ) -> list[Dataset]:
        breaker = await breaker_registry.get("sra")
        await breaker.before()
        sra = SRAClient()
        pubmed = PubMedClient()
        icite = ICiteClient()
        try:
            try:
                records = await sra.fetch_term(term, max_results=max_results)
            except Exception:
                await breaker.record_failure()
                raise
            await breaker.record_success()
            logger.info("sra_records_fetched", term=term, count=len(records))

            papers = await self._enrich_papers_from_pmids(
                pmid_collector=lambda: {pid for r in records for pid in r.pubmed_ids},
                pubmed=pubmed,
                icite=icite,
            )

            datasets: list[Dataset] = []
            scoring = ScoringService(self.session)
            for record in records:
                ds = await self._upsert_sra_dataset(record, papers)
                datasets.append(ds)
                if score:
                    await scoring.score_dataset(ds)

            await self.session.commit()
            return datasets
        finally:
            await sra.close()
            await pubmed.close()
            await icite.close()

    async def ingest_zenodo_term(
        self,
        term: str,
        *,
        max_results: int = 100,
        score: bool = True,
    ) -> list[Dataset]:
        breaker = await breaker_registry.get("zenodo")
        await breaker.before()
        zenodo = ZenodoClient()
        try:
            try:
                records = await zenodo.fetch_term(term, max_results=max_results)
            except Exception:
                await breaker.record_failure()
                raise
            await breaker.record_success()
            logger.info("zenodo_records_fetched", term=term, count=len(records))

            datasets: list[Dataset] = []
            scoring = ScoringService(self.session)
            for record in records:
                ds = await self._upsert_zenodo_dataset(record)
                datasets.append(ds)
                if score:
                    await scoring.score_dataset(ds)

            await self.session.commit()
            return datasets
        finally:
            await zenodo.close()

    async def ingest_ena_term(
        self,
        term: str,
        *,
        max_results: int = 50,
        score: bool = True,
    ) -> list[Dataset]:
        breaker = await breaker_registry.get("ena")
        await breaker.before()
        ena = ENAClient()
        try:
            try:
                records = await ena.fetch_term(term, max_results=max_results)
            except Exception:
                await breaker.record_failure()
                raise
            await breaker.record_success()
            logger.info("ena_records_fetched", term=term, count=len(records))

            datasets: list[Dataset] = []
            scoring = ScoringService(self.session)
            for record in records:
                ds = await self._upsert_ena_dataset(record)
                datasets.append(ds)
                if score:
                    await scoring.score_dataset(ds)

            await self.session.commit()
            return datasets
        finally:
            await ena.close()

    async def ingest_expression_atlas_term(
        self,
        term: str,
        *,
        max_results: int = 50,
        score: bool = True,
    ) -> list[Dataset]:
        breaker = await breaker_registry.get("expression_atlas")
        await breaker.before()
        gxa = ExpressionAtlasClient()
        try:
            try:
                records = await gxa.fetch_term(term, max_results=max_results)
            except Exception:
                await breaker.record_failure()
                raise
            await breaker.record_success()
            logger.info("gxa_records_fetched", term=term, count=len(records))

            datasets: list[Dataset] = []
            scoring = ScoringService(self.session)
            for record in records:
                ds = await self._upsert_gxa_dataset(record)
                datasets.append(ds)
                if score:
                    await scoring.score_dataset(ds)

            await self.session.commit()
            return datasets
        finally:
            await gxa.close()

    async def ingest_hca_term(
        self,
        term: str,
        *,
        max_results: int = 25,
        score: bool = True,
    ) -> list[Dataset]:
        breaker = await breaker_registry.get("hca")
        await breaker.before()
        hca = HCADataPortalClient()
        try:
            try:
                records = await hca.fetch_term(term, max_results=max_results)
            except Exception:
                await breaker.record_failure()
                raise
            await breaker.record_success()
            logger.info("hca_records_fetched", term=term, count=len(records))

            datasets: list[Dataset] = []
            scoring = ScoringService(self.session)
            for record in records:
                ds = await self._upsert_hca_dataset(record)
                datasets.append(ds)
                if score:
                    await scoring.score_dataset(ds)

            await self.session.commit()
            return datasets
        finally:
            await hca.close()

    async def enrich_with_open_targets(
        self,
        dataset: Dataset,
        *,
        size: int = 25,
    ) -> int:
        """Enrich `Dataset.metadata_normalized` with Open Targets associations.

        Looks up disease via the dataset's free-text disease field, fetches
        the top N target associations, and stores them under
        `metadata_normalized["open_targets"]`. Returns the number of
        associations stored. Idempotent.
        """
        if not dataset.disease:
            return 0
        breaker = await breaker_registry.get("open_targets")
        await breaker.before()
        client = OpenTargetsClient()
        try:
            try:
                results = await client.fetch_term(dataset.disease, max_results=size)
            except Exception:
                await breaker.record_failure()
                raise
            await breaker.record_success()
        finally:
            await client.close()
        if not results:
            return 0
        disease = results[0]
        meta = dict(dataset.metadata_normalized or {})
        meta["open_targets"] = {
            "efo_id": disease.efo_id,
            "name": disease.name,
            "therapeutic_areas": disease.therapeutic_areas,
            "associations": [
                {
                    "target_id": a.target_id,
                    "target_symbol": a.target_symbol,
                    "target_name": a.target_name,
                    "biotype": a.biotype,
                    "overall_score": a.overall_score,
                    "genetic_score": a.genetic_score,
                    "rna_expression_score": a.rna_expression_score,
                }
                for a in disease.associations
            ],
        }
        dataset.metadata_normalized = meta
        return len(disease.associations)

    async def refresh_existing_datasets(
        self,
        *,
        older_than_hours: int = 24,
        limit: int = 200,
    ) -> int:
        """Re-fetch metadata + citations for stale datasets.

        Walks through datasets whose `indexed_at` (or `updated_at`) is older
        than `older_than_hours`, dispatches per-source refresh, and updates
        `papers_derived_count`/`citations_count`. Records the
        `metaomix_ingestion_records_total{kind='refresh'}` metric.
        """
        from datetime import UTC, datetime, timedelta

        from app.observability.metrics import ingestion_records_total

        cutoff = datetime.now(UTC) - timedelta(hours=older_than_hours)
        stmt = (
            select(Dataset)
            .where(
                (Dataset.indexed_at.is_(None))
                | (Dataset.indexed_at < cutoff)
            )
            .order_by(Dataset.indexed_at.asc().nulls_first())
            .limit(limit)
        )
        rows = list((await self.session.execute(stmt)).scalars().all())
        if not rows:
            return 0
        pubmed = PubMedClient()
        icite = ICiteClient()
        refreshed = 0
        try:
            for ds in rows:
                pmids: list[str] = list({p.pmid for p in (ds.papers or []) if p.pmid})
                cite_map: dict[str, Any] = {}
                if pmids:
                    try:
                        cite_map = await icite.fetch(pmids)
                    except Exception as exc:  # noqa: BLE001
                        logger.warning(
                            "icite_refresh_failed",
                            dataset_id=str(ds.id),
                            error=str(exc),
                        )
                citations_total = 0
                for paper in ds.papers or []:
                    cite = cite_map.get(paper.pmid)
                    if cite is not None:
                        paper.citations_count = cite.citations_count
                        paper.relative_citation_ratio = cite.relative_citation_ratio
                    citations_total += paper.citations_count or 0
                ds.citations_count = citations_total
                ds.papers_derived_count = len(ds.papers or [])
                ds.indexed_at = datetime.now(UTC)
                ingestion_records_total.labels(
                    source=ds.source,
                    kind="refresh",
                    status="ok",
                ).inc()
                refreshed += 1
            await self.session.commit()
        finally:
            await pubmed.close()
            await icite.close()
        return refreshed

    async def _enrich_papers_from_pmids(
        self,
        *,
        pmid_collector,
        pubmed: PubMedClient,
        icite: ICiteClient,
    ) -> dict[str, Paper]:
        pmids: list[str] = sorted(pmid_collector())
        papers: dict[str, Paper] = {}
        if not pmids:
            return papers
        pm_records = await pubmed.fetch(pmids)
        cite_map = await icite.fetch(pmids)
        for pm in pm_records:
            cite = cite_map.get(pm.pmid)
            paper = await self._upsert_paper(
                pmid=pm.pmid,
                doi=pm.doi,
                title=pm.title,
                abstract=pm.abstract,
                journal=pm.journal,
                year=pm.year,
                authors=pm.authors,
                mesh_terms=pm.mesh_terms,
                citations_count=cite.citations_count if cite else 0,
                relative_citation_ratio=cite.relative_citation_ratio if cite else None,
            )
            papers[pm.pmid] = paper
        return papers

    async def _upsert_geo_dataset(
        self, record: GEORecord, paper_lookup: dict[str, Paper]
    ) -> Dataset:
        normalized = normalize_metadata(
            {
                "title": record.title,
                "summary": record.summary,
                "organism": record.organism,
                "platform": record.platform,
                "year": record.publication_date,
                "sample_count": record.sample_count,
            }
        )
        url = f"https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc={record.accession}"
        existing = await self._get_dataset("GEO", record.accession)
        if existing is None:
            existing = Dataset(
                source="GEO",
                external_id=record.accession,
                title=record.title,
                summary=record.summary,
                organism=normalized.get("organism"),
                disease=normalized.get("disease"),
                disease_category=normalized.get("disease_category"),
                tissue=normalized.get("tissue"),
                data_type=normalized.get("data_type"),
                platform=record.platform,
                year=normalized.get("year"),
                sample_count=record.sample_count,
                source_url=url,
                metadata_raw=record.raw,
                metadata_normalized=normalized,
                indexed_at=datetime.now(UTC),
                tags=[],
                samples=[],
                papers=[],
                score_breakdowns=[],
            )
            self.session.add(existing)
            await self.session.flush()
        else:
            existing.title = record.title
            existing.summary = record.summary
            existing.organism = normalized.get("organism") or existing.organism
            existing.disease = normalized.get("disease") or existing.disease
            existing.disease_category = (
                normalized.get("disease_category") or existing.disease_category
            )
            existing.tissue = normalized.get("tissue") or existing.tissue
            existing.data_type = normalized.get("data_type") or existing.data_type
            existing.platform = record.platform or existing.platform
            existing.year = normalized.get("year") or existing.year
            existing.sample_count = record.sample_count
            existing.metadata_raw = record.raw
            existing.metadata_normalized = normalized
            existing.indexed_at = datetime.now(UTC)

        existing.papers_derived_count = len(record.pubmed_ids)
        if record.pubmed_ids:
            citations = sum(
                paper_lookup[pid].citations_count
                for pid in record.pubmed_ids
                if pid in paper_lookup
            )
            existing.citations_count = citations
            existing_papers = list(existing.papers)
            existing_pmids = {p.pmid for p in existing_papers}
            for pid in record.pubmed_ids:
                paper = paper_lookup.get(pid)
                if paper and paper.pmid not in existing_pmids:
                    existing.papers.append(paper)
        return existing

    async def _upsert_sra_dataset(
        self, record: SRARecord, paper_lookup: dict[str, Paper]
    ) -> Dataset:
        title = record.title or f"SRA {record.accession}"
        summary = record.summary
        normalized = normalize_metadata(
            {
                "title": title,
                "summary": summary,
                "organism": record.organism,
                "data_type": _sra_data_type(record.library_strategy, record.library_source),
                "platform": record.instrument,
                "year": record.publication_date,
                "sample_count": record.sample_count,
            }
        )
        url = f"https://www.ncbi.nlm.nih.gov/sra/{record.accession}"
        existing = await self._get_dataset("SRA", record.accession)

        metadata_raw = dict(record.raw)
        metadata_raw["geo_accessions"] = record.geo_accessions
        metadata_raw["bioproject"] = record.bioproject
        metadata_raw["study_accession"] = record.study_accession
        metadata_raw["library_strategy"] = record.library_strategy
        metadata_raw["library_source"] = record.library_source
        metadata_raw["total_spots"] = record.total_spots
        metadata_raw["total_bases"] = record.total_bases

        if existing is None:
            existing = Dataset(
                source="SRA",
                external_id=record.accession,
                title=title,
                summary=summary,
                organism=normalized.get("organism") or normalize_organism(record.organism),
                disease=normalized.get("disease"),
                disease_category=normalized.get("disease_category"),
                tissue=normalized.get("tissue"),
                data_type=normalized.get("data_type"),
                platform=record.instrument,
                year=normalized.get("year"),
                sample_count=record.sample_count,
                source_url=url,
                raw_data_available=True,
                metadata_raw=metadata_raw,
                metadata_normalized=normalized,
                indexed_at=datetime.now(UTC),
                tags=[],
                samples=[],
                papers=[],
                score_breakdowns=[],
            )
            self.session.add(existing)
            await self.session.flush()
        else:
            existing.title = title
            existing.summary = summary
            existing.organism = (
                normalized.get("organism")
                or normalize_organism(record.organism)
                or existing.organism
            )
            existing.disease_category = (
                normalized.get("disease_category") or existing.disease_category
            )
            existing.data_type = normalized.get("data_type") or existing.data_type
            existing.platform = record.instrument or existing.platform
            existing.year = normalized.get("year") or existing.year
            existing.sample_count = record.sample_count
            existing.metadata_raw = metadata_raw
            existing.metadata_normalized = normalized
            existing.indexed_at = datetime.now(UTC)

        for gse in record.geo_accessions:
            tag_text = gse
            existing_tags = {t.tag for t in (existing.tags or [])}
            if tag_text not in existing_tags:
                from app.models.dataset import DatasetTag

                existing.tags.append(
                    DatasetTag(
                        tag=tag_text,
                        namespace="geo_link",
                    )
                )

        existing.papers_derived_count = len(record.pubmed_ids)
        if record.pubmed_ids:
            citations = sum(
                paper_lookup[pid].citations_count
                for pid in record.pubmed_ids
                if pid in paper_lookup
            )
            existing.citations_count = citations
            existing_papers = list(existing.papers)
            existing_pmids = {p.pmid for p in existing_papers}
            for pid in record.pubmed_ids:
                paper = paper_lookup.get(pid)
                if paper and paper.pmid not in existing_pmids:
                    existing.papers.append(paper)
        return existing

    async def _upsert_zenodo_dataset(self, record: ZenodoRecord) -> Dataset:
        title = record.title or f"Zenodo record {record.record_id}"
        organism = _detect_organism_from_keywords(record.keywords) or _detect_organism_from_text(
            record.description
        )
        data_type = detect_data_type(
            record.upload_type,
            record.resource_type,
            record.title,
            record.description,
        )
        disease = _detect_disease_from_text(record.description, record.keywords)
        disease_category = detect_disease_category(disease=disease, summary=record.description)
        year = _coerce_year(record.publication_date)

        normalized = {
            "title": title,
            "summary": record.description,
            "organism": organism,
            "disease": disease,
            "disease_category": disease_category,
            "data_type": data_type,
            "platform": None,
            "year": year,
            "sample_count": 0,
            "source_url": record.landing_url,
            "raw_files_url": record.download_url,
        }

        existing = await self._get_dataset("Zenodo", record.record_id)
        metadata_raw = dict(record.raw)
        metadata_raw["doi"] = record.doi
        metadata_raw["communities"] = record.communities
        metadata_raw["keywords"] = record.keywords
        metadata_raw["creators"] = record.creators
        metadata_raw["files_count"] = record.files_count
        metadata_raw["size_bytes"] = record.size_bytes
        metadata_raw["related_identifiers"] = record.related_identifiers

        if existing is None:
            existing = Dataset(
                source="Zenodo",
                external_id=record.record_id,
                title=title,
                summary=record.description,
                organism=organism,
                disease=disease,
                disease_category=disease_category,
                data_type=data_type,
                year=year,
                sample_count=0,
                source_url=record.landing_url,
                raw_files_url=record.download_url,
                raw_data_available=record.files_count > 0,
                metadata_raw=metadata_raw,
                metadata_normalized=normalized,
                indexed_at=datetime.now(UTC),
                tags=[],
                samples=[],
                papers=[],
                score_breakdowns=[],
            )
            self.session.add(existing)
            await self.session.flush()
        else:
            existing.title = title
            existing.summary = record.description
            existing.organism = organism or existing.organism
            existing.disease = disease or existing.disease
            existing.disease_category = disease_category or existing.disease_category
            existing.data_type = data_type or existing.data_type
            existing.year = year or existing.year
            existing.source_url = record.landing_url
            existing.raw_files_url = record.download_url
            existing.metadata_raw = metadata_raw
            existing.metadata_normalized = normalized
            existing.indexed_at = datetime.now(UTC)

        for community in record.communities:
            existing_tags = {t.tag for t in (existing.tags or [])}
            tag_text = f"community:{community}"
            if tag_text not in existing_tags:
                from app.models.dataset import DatasetTag

                existing.tags.append(DatasetTag(tag=tag_text, namespace="zenodo"))

        return existing

    async def _upsert_ena_dataset(self, record: ENARecord) -> Dataset:
        title = record.title or f"ENA {record.accession}"
        normalized = normalize_metadata(
            {
                "title": title,
                "summary": record.description,
                "organism": record.organism,
                "data_type": _ena_data_type(record.library_strategy, record.library_source),
                "platform": record.instrument,
                "year": record.publication_date,
                "sample_count": record.sample_count,
            }
        )
        landing = f"https://www.ebi.ac.uk/ena/browser/view/{record.accession}"
        existing = await self._get_dataset("ENA", record.accession)
        meta_raw = dict(record.raw)
        meta_raw["bioproject"] = record.bioproject
        meta_raw["center_name"] = record.center_name
        meta_raw["library_strategy"] = record.library_strategy
        meta_raw["library_source"] = record.library_source
        if existing is None:
            existing = Dataset(
                source="ENA",
                external_id=record.accession,
                title=title,
                summary=record.description,
                organism=normalized.get("organism") or normalize_organism(record.organism),
                disease=normalized.get("disease"),
                disease_category=normalized.get("disease_category"),
                tissue=normalized.get("tissue"),
                data_type=normalized.get("data_type"),
                platform=record.instrument,
                year=normalized.get("year"),
                sample_count=record.sample_count,
                source_url=landing,
                raw_data_available=True,
                metadata_raw=meta_raw,
                metadata_normalized=normalized,
                indexed_at=datetime.now(UTC),
                tags=[],
                samples=[],
                papers=[],
                score_breakdowns=[],
            )
            self.session.add(existing)
            await self.session.flush()
        else:
            existing.title = title
            existing.summary = record.description
            existing.organism = (
                normalized.get("organism")
                or normalize_organism(record.organism)
                or existing.organism
            )
            existing.data_type = normalized.get("data_type") or existing.data_type
            existing.platform = record.instrument or existing.platform
            existing.year = normalized.get("year") or existing.year
            existing.sample_count = record.sample_count or existing.sample_count
            existing.metadata_raw = meta_raw
            existing.metadata_normalized = normalized
            existing.indexed_at = datetime.now(UTC)
        return existing

    async def _upsert_gxa_dataset(self, record: ExpressionAtlasRecord) -> Dataset:
        title = record.title or f"Expression Atlas {record.accession}"
        normalized = normalize_metadata(
            {
                "title": title,
                "summary": record.description,
                "organism": record.organism,
                "data_type": "RNA-seq processed",
                "platform": record.technology_type,
                "year": record.publication_date,
                "sample_count": record.assay_count,
            }
        )
        existing = await self._get_dataset("ExpressionAtlas", record.accession)
        meta_raw = dict(record.raw)
        meta_raw["factors"] = record.factors
        meta_raw["experiment_type"] = record.experiment_type
        meta_raw["technology_type"] = record.technology_type
        if existing is None:
            existing = Dataset(
                source="ExpressionAtlas",
                external_id=record.accession,
                title=title,
                summary=record.description,
                organism=normalized.get("organism") or normalize_organism(record.organism),
                disease=normalized.get("disease"),
                disease_category=normalized.get("disease_category"),
                tissue=normalized.get("tissue"),
                data_type="RNA-seq processed",
                platform=record.technology_type,
                year=normalized.get("year"),
                sample_count=record.assay_count,
                source_url=record.landing_url,
                raw_files_url=record.raw_files_url,
                raw_data_available=False,
                processed_data_available=True,
                metadata_raw=meta_raw,
                metadata_normalized=normalized,
                indexed_at=datetime.now(UTC),
                tags=[],
                samples=[],
                papers=[],
                score_breakdowns=[],
            )
            self.session.add(existing)
            await self.session.flush()
        else:
            existing.title = title
            existing.summary = record.description
            existing.organism = (
                normalized.get("organism")
                or normalize_organism(record.organism)
                or existing.organism
            )
            existing.data_type = "RNA-seq processed"
            existing.platform = record.technology_type or existing.platform
            existing.year = normalized.get("year") or existing.year
            existing.sample_count = record.assay_count or existing.sample_count
            existing.source_url = record.landing_url
            existing.raw_files_url = record.raw_files_url
            existing.metadata_raw = meta_raw
            existing.metadata_normalized = normalized
            existing.indexed_at = datetime.now(UTC)
        return existing

    async def _upsert_hca_dataset(self, record: HCARecord) -> Dataset:
        title = record.title or f"HCA {record.project_uuid}"
        disease = record.disease[0] if record.disease else None
        normalized = normalize_metadata(
            {
                "title": title,
                "summary": record.description,
                "organism": record.organism,
                "data_type": "scRNA-seq",
                "platform": (record.library_construction or [None])[0],
                "sample_count": record.sample_count or record.cell_count,
                "disease": disease,
            }
        )
        existing = await self._get_dataset("HCA", record.project_uuid)
        meta_raw = dict(record.raw)
        meta_raw["organ"] = record.organ
        meta_raw["disease"] = record.disease
        meta_raw["library_construction"] = record.library_construction
        meta_raw["cell_count"] = record.cell_count
        meta_raw["publication_dois"] = record.publication_dois
        if existing is None:
            existing = Dataset(
                source="HCA",
                external_id=record.project_uuid,
                title=title,
                summary=record.description,
                organism=normalized.get("organism") or normalize_organism(record.organism),
                disease=disease,
                disease_category=normalized.get("disease_category"),
                tissue=(record.organ[0] if record.organ else None),
                data_type="scRNA-seq",
                platform=(record.library_construction or [None])[0],
                year=normalized.get("year"),
                sample_count=record.sample_count or record.cell_count,
                source_url=record.landing_url,
                raw_data_available=True,
                processed_data_available=True,
                metadata_raw=meta_raw,
                metadata_normalized=normalized,
                indexed_at=datetime.now(UTC),
                tags=[],
                samples=[],
                papers=[],
                score_breakdowns=[],
            )
            self.session.add(existing)
            await self.session.flush()
        else:
            existing.title = title
            existing.summary = record.description
            existing.organism = (
                normalized.get("organism")
                or normalize_organism(record.organism)
                or existing.organism
            )
            existing.disease = disease or existing.disease
            existing.tissue = (record.organ[0] if record.organ else None) or existing.tissue
            existing.data_type = "scRNA-seq"
            existing.sample_count = record.sample_count or record.cell_count or existing.sample_count
            existing.source_url = record.landing_url
            existing.metadata_raw = meta_raw
            existing.metadata_normalized = normalized
            existing.indexed_at = datetime.now(UTC)
        return existing

    async def _get_dataset(self, source: str, external_id: str) -> Dataset | None:
        stmt = (
            select(Dataset)
            .where(Dataset.source == source)
            .where(Dataset.external_id == external_id)
        )
        return (await self.session.execute(stmt)).scalars().first()

    async def _upsert_paper(
        self,
        *,
        pmid: str,
        doi: str | None,
        title: str,
        abstract: str | None,
        journal: str | None,
        year: int | None,
        authors: list[str],
        mesh_terms: list[str],
        citations_count: int,
        relative_citation_ratio: float | None,
    ) -> Paper:
        stmt = select(Paper).where(Paper.pmid == pmid)
        existing = (await self.session.execute(stmt)).scalars().first()
        now = datetime.now(UTC)
        if existing is None:
            existing = Paper(
                pmid=pmid,
                doi=doi,
                title=title,
                abstract=abstract,
                journal=journal,
                year=year,
                authors=authors,
                mesh_terms=mesh_terms,
                citations_count=citations_count,
                relative_citation_ratio=relative_citation_ratio,
                fetched_at=now,
            )
            self.session.add(existing)
            await self.session.flush()
        else:
            existing.title = title
            existing.abstract = abstract
            existing.journal = journal
            existing.year = year or existing.year
            existing.authors = authors or existing.authors
            existing.mesh_terms = mesh_terms or existing.mesh_terms
            existing.citations_count = citations_count
            existing.relative_citation_ratio = relative_citation_ratio
            existing.doi = doi or existing.doi
            existing.fetched_at = now
        return existing


__all__ = ["CircuitOpenError", "IngestionService"]


def _ena_data_type(library_strategy: str | None, library_source: str | None) -> str | None:
    return _sra_data_type(library_strategy, library_source)


def _sra_data_type(library_strategy: str | None, library_source: str | None) -> str | None:
    if not library_strategy:
        return None
    s = library_strategy.upper()
    src = (library_source or "").upper()
    if "RNA-SEQ" in s or "TRANSCRIPTOMIC" in src:
        return "RNA-seq"
    if s == "WGS":
        return "WGS"
    if s == "WES":
        return "WES"
    if "ATAC" in s:
        return "ATAC-seq"
    if "CHIP" in s:
        return "ChIP-seq"
    if "AMPLICON" in s or "16S" in s:
        return "microbiome"
    if "METAGENOMIC" in src:
        return "microbiome"
    return library_strategy


_ORGANISM_KEYWORDS = {
    "homo sapiens": "Homo sapiens",
    "human": "Homo sapiens",
    "mus musculus": "Mus musculus",
    "mouse": "Mus musculus",
    "rattus norvegicus": "Rattus norvegicus",
    "rat": "Rattus norvegicus",
}


def _detect_organism_from_keywords(keywords: list[str]) -> str | None:
    blob = " ".join(k.lower() for k in keywords)
    for needle, organism in _ORGANISM_KEYWORDS.items():
        if needle in blob:
            return organism
    return None


def _detect_organism_from_text(text: str | None) -> str | None:
    if not text:
        return None
    lowered = text.lower()
    for needle, organism in _ORGANISM_KEYWORDS.items():
        if needle in lowered:
            return organism
    return None


def _detect_disease_from_text(summary: str | None, keywords: list[str]) -> str | None:
    blob = ((summary or "") + " " + " ".join(keywords)).lower()
    candidates = (
        "alzheimer",
        "parkinson",
        "diabetes",
        "lupus",
        "covid-19",
        "covid",
        "cancer",
        "carcinoma",
        "leukemia",
        "schizophrenia",
        "depression",
        "autism",
        "huntington",
    )
    for c in candidates:
        if c in blob:
            return c.replace("covid-19", "COVID-19").title() if c != "covid" else "COVID-19"
    return None


def _coerce_year(value) -> int | None:
    if value is None:
        return None
    s = str(value)
    digits = "".join(c for c in s[:4] if c.isdigit())
    if len(digits) != 4:
        import re

        match = re.search(r"(19|20)\d{2}", s)
        if not match:
            return None
        digits = match.group(0)
    year = int(digits)
    return year if 1900 <= year <= 2100 else None
