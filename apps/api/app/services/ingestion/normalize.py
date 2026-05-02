from __future__ import annotations

import re
from typing import Any

ORGANISM_ALIASES = {
    "human": "Homo sapiens",
    "humans": "Homo sapiens",
    "homo sapiens": "Homo sapiens",
    "h. sapiens": "Homo sapiens",
    "mouse": "Mus musculus",
    "mus musculus": "Mus musculus",
    "rat": "Rattus norvegicus",
    "rattus norvegicus": "Rattus norvegicus",
    "zebrafish": "Danio rerio",
    "fly": "Drosophila melanogaster",
    "yeast": "Saccharomyces cerevisiae",
}

DATA_TYPE_PATTERNS = (
    (re.compile(r"\bsingle[ -]?cell( rna[- ]?seq)?\b", re.I), "scRNA-seq"),
    (re.compile(r"\bsc[ -]?rna[- ]?seq\b", re.I), "scRNA-seq"),
    (re.compile(r"\bspatial transcriptomics\b", re.I), "spatial-transcriptomics"),
    (re.compile(r"\brna[- ]?seq(uencing)?\b", re.I), "RNA-seq"),
    (re.compile(r"\bmicroarray\b", re.I), "microarray"),
    (re.compile(r"\bchip[- ]?seq\b", re.I), "ChIP-seq"),
    (re.compile(r"\batac[- ]?seq\b", re.I), "ATAC-seq"),
    (re.compile(r"\bmeta?genomic|microbiome|16s\b", re.I), "microbiome"),
    (re.compile(r"\bproteomic", re.I), "proteomics"),
    (re.compile(r"\bmetabolomic", re.I), "metabolomics"),
    (re.compile(r"\bimaging|microscopy\b", re.I), "imaging"),
)

DISEASE_CATEGORY_PATTERNS = (
    (
        re.compile(r"alzheimer|dementia|parkinson|huntington|als|neurodegener", re.I),
        "neurodegeneration",
    ),
    (
        re.compile(
            r"cancer|carcinoma|tumor|tumour|leukemia|lymphoma|melanoma|sarcoma|neoplasm", re.I
        ),
        "oncology",
    ),
    (re.compile(r"depression|anxiety|schizophrenia|bipolar|psychiatr|autism", re.I), "psychiatry"),
    (re.compile(r"diabetes|obesity|metabolic syndrome", re.I), "metabolic"),
    (re.compile(r"lupus|rheumatoid|autoimmune|sclerosis|psoriasis", re.I), "autoimmune"),
    (re.compile(r"cardiovascular|heart|atherosclerosis|infarction|stroke", re.I), "cardiovascular"),
    (re.compile(r"infection|infectious|covid|sars|hiv|malaria|tuberculosis", re.I), "infectious"),
    (re.compile(r"aging|senescence|longevity", re.I), "aging"),
    (re.compile(r"microbiome|gut flora", re.I), "microbiome"),
)


def normalize_organism(value: str | None) -> str | None:
    if not value:
        return None
    key = value.strip().lower()
    return ORGANISM_ALIASES.get(
        key, value.strip().title() if " " not in value.strip() else value.strip()
    )


def detect_data_type(*texts: str | None) -> str | None:
    blob = " ".join(t for t in texts if t)
    for pattern, label in DATA_TYPE_PATTERNS:
        if pattern.search(blob):
            return label
    return None


def detect_disease_category(*, disease: str | None, summary: str | None = None) -> str | None:
    blob = " ".join(filter(None, (disease, summary)))
    for pattern, label in DISEASE_CATEGORY_PATTERNS:
        if pattern.search(blob):
            return label
    return None


def normalize_disease(value: str | None) -> str | None:
    if not value:
        return None
    cleaned = re.sub(r"\s+", " ", value).strip()
    cleaned = re.sub(r"['’]s\b", "", cleaned)
    return cleaned[:256]


def normalize_metadata(raw: dict[str, Any]) -> dict[str, Any]:
    title = (raw.get("title") or "").strip()
    summary = (raw.get("summary") or "").strip()
    disease = normalize_disease(raw.get("disease") or raw.get("condition"))
    organism = normalize_organism(raw.get("organism"))
    data_type = detect_data_type(
        raw.get("data_type"), raw.get("type"), title, summary, raw.get("platform")
    )
    disease_category = detect_disease_category(disease=disease, summary=summary)
    sample_count = raw.get("sample_count") or 0
    if isinstance(sample_count, str):
        try:
            sample_count = int(sample_count)
        except ValueError:
            sample_count = 0

    return {
        "title": title,
        "summary": summary,
        "disease": disease,
        "disease_category": disease_category,
        "organism": organism,
        "tissue": (raw.get("tissue") or "").strip() or None,
        "data_type": data_type,
        "platform": (raw.get("platform") or "").strip() or None,
        "year": _coerce_year(raw.get("year") or raw.get("publication_date")),
        "sample_count": sample_count,
        "source_url": raw.get("source_url"),
        "raw_files_url": raw.get("raw_files_url"),
    }


def _coerce_year(value: Any) -> int | None:
    if value is None:
        return None
    if isinstance(value, int):
        return value if 1900 <= value <= 2100 else None
    s = str(value)
    m = re.search(r"(19|20)\d{2}", s)
    if not m:
        return None
    year = int(m.group(0))
    return year if 1900 <= year <= 2100 else None
