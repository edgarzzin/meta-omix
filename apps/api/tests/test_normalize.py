from __future__ import annotations

from app.services.ingestion.normalize import (
    detect_data_type,
    detect_disease_category,
    normalize_disease,
    normalize_metadata,
    normalize_organism,
)


def test_normalize_organism() -> None:
    assert normalize_organism("human") == "Homo sapiens"
    assert normalize_organism("Homo sapiens") == "Homo sapiens"
    assert normalize_organism("mouse") == "Mus musculus"
    assert normalize_organism(None) is None


def test_detect_data_type() -> None:
    assert detect_data_type("Single-cell RNA-seq of pancreas") == "scRNA-seq"
    assert detect_data_type("RNA sequencing of tumor") == "RNA-seq"
    assert detect_data_type("ChIP-seq for H3K27ac") == "ChIP-seq"
    assert detect_data_type("16S microbiome amplicon") == "microbiome"
    assert detect_data_type(None) is None


def test_detect_disease_category() -> None:
    assert detect_disease_category(disease="Alzheimer's disease") == "neurodegeneration"
    assert detect_disease_category(disease="Lung carcinoma") == "oncology"
    assert (
        detect_disease_category(disease=None, summary="patients with major depression")
        == "psychiatry"
    )


def test_normalize_disease_strips_apostrophes() -> None:
    assert normalize_disease("Alzheimer's disease") == "Alzheimer disease"


def test_normalize_metadata_pipeline() -> None:
    out = normalize_metadata(
        {
            "title": "RNA-seq of human glioblastoma",
            "summary": "We performed RNA sequencing on tumor samples",
            "organism": "Human",
            "year": "2021/05/14",
            "sample_count": "120",
        }
    )
    assert out["organism"] == "Homo sapiens"
    assert out["data_type"] == "RNA-seq"
    assert out["year"] == 2021
    assert out["sample_count"] == 120
    assert out["disease_category"] == "oncology"
