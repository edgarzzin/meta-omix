from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.ingestion.geo import GEORecord
from app.services.ingestion.service import IngestionService
from app.services.ingestion.sra import SRARecord
from app.services.ingestion.zenodo import ZenodoRecord


def _mock_session() -> MagicMock:
    session = MagicMock()
    session.add = MagicMock()
    session.flush = AsyncMock()
    session.commit = AsyncMock()
    result = MagicMock()
    result.scalars = MagicMock(return_value=MagicMock(first=MagicMock(return_value=None)))
    session.execute = AsyncMock(return_value=result)
    return session


@pytest.mark.asyncio
async def test_ingest_geo_term_calls_clients_and_commits() -> None:
    session = _mock_session()
    service = IngestionService(session)

    record = GEORecord(
        accession="GSE10000",
        title="Test",
        summary="Summary",
        organism="Homo sapiens",
        sample_count=20,
        platform="Illumina",
        publication_date="2022/01/01",
        pubmed_ids=[],
        raw={},
    )

    with (
        patch("app.services.ingestion.service.GEOClient") as geo_cls,
        patch("app.services.ingestion.service.PubMedClient") as pubmed_cls,
        patch("app.services.ingestion.service.ICiteClient") as icite_cls,
    ):
        geo_instance = AsyncMock()
        geo_instance.fetch_term = AsyncMock(return_value=[record])
        geo_instance.close = AsyncMock()
        geo_cls.return_value = geo_instance

        pubmed_instance = AsyncMock()
        pubmed_instance.close = AsyncMock()
        pubmed_cls.return_value = pubmed_instance

        icite_instance = AsyncMock()
        icite_instance.close = AsyncMock()
        icite_cls.return_value = icite_instance

        datasets = await service.ingest_geo_term("alzheimer", max_results=10, score=False)

    assert len(datasets) == 1
    session.add.assert_called()
    session.commit.assert_awaited()


@pytest.mark.asyncio
async def test_ingest_sra_term_creates_dataset_with_geo_link() -> None:
    session = _mock_session()
    service = IngestionService(session)

    record = SRARecord(
        accession="SRR123",
        study_accession="SRP100",
        bioproject="PRJNA123",
        title="SRA test",
        summary=None,
        organism="Homo sapiens",
        sample_count=10,
        library_strategy="RNA-Seq",
        library_source="TRANSCRIPTOMIC",
        instrument="Illumina HiSeq",
        total_spots=1000,
        total_bases=100000,
        publication_date="2022-01-01",
        pubmed_ids=[],
        geo_accessions=["GSE99999"],
        raw={},
    )

    with (
        patch("app.services.ingestion.service.SRAClient") as sra_cls,
        patch("app.services.ingestion.service.PubMedClient") as pubmed_cls,
        patch("app.services.ingestion.service.ICiteClient") as icite_cls,
    ):
        sra_instance = AsyncMock()
        sra_instance.fetch_term = AsyncMock(return_value=[record])
        sra_instance.close = AsyncMock()
        sra_cls.return_value = sra_instance

        pubmed_instance = AsyncMock()
        pubmed_instance.close = AsyncMock()
        pubmed_cls.return_value = pubmed_instance

        icite_instance = AsyncMock()
        icite_instance.close = AsyncMock()
        icite_cls.return_value = icite_instance

        datasets = await service.ingest_sra_term("alzheimer", max_results=5, score=False)

    assert len(datasets) == 1
    assert datasets[0].source == "SRA"
    assert datasets[0].external_id == "SRR123"


@pytest.mark.asyncio
async def test_ingest_zenodo_term_creates_dataset() -> None:
    session = _mock_session()
    service = IngestionService(session)

    record = ZenodoRecord(
        record_id="999",
        doi="10.5281/zenodo.999",
        title="Zenodo dataset",
        description="Description for COVID-19 biomarker dataset.",
        keywords=["COVID-19", "biomarker"],
        creators=["Curie M"],
        communities=["covid-19"],
        publication_date="2022-05-01",
        upload_type="dataset",
        resource_type="dataset",
        license_id="CC-BY-4.0",
        files_count=2,
        size_bytes=5_000_000,
        download_url="https://zenodo.org/file",
        landing_url="https://zenodo.org/record/999",
        related_identifiers=[],
        raw={},
    )

    with patch("app.services.ingestion.service.ZenodoClient") as zenodo_cls:
        zenodo_instance = AsyncMock()
        zenodo_instance.fetch_term = AsyncMock(return_value=[record])
        zenodo_instance.close = AsyncMock()
        zenodo_cls.return_value = zenodo_instance

        datasets = await service.ingest_zenodo_term("biomarker", max_results=5, score=False)

    assert len(datasets) == 1
    assert datasets[0].source == "Zenodo"
    assert datasets[0].external_id == "999"
    assert (datasets[0].disease or "").lower().startswith("covid")
