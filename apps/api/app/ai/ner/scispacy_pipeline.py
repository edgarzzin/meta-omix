"""scispacy NER + optional UMLS entity linker.

Wraps `en_core_sci_lg` and `scispacy.linking.EntityLinker`. The pipeline is
loaded lazily on first call: cold-start downloads the model into the
HuggingFace / spaCy cache (~1.6 GB for `en_core_sci_lg` plus the UMLS
linker corpus). Subsequent calls reuse the in-process pipeline.

Provides both sync (`extract_entities`) and async (`extract_entities_async`,
runs the spaCy call in a worker thread) variants. The async variant is
preferred from FastAPI / Celery code paths.

Returns a list of `BiomedicalEntity` records: each carries the surface
mention, character offsets, the most-confident UMLS CUI (when the linker
is enabled) and the normalised entity type.
"""

from __future__ import annotations

import threading
from collections.abc import Iterable
from dataclasses import asdict, dataclass

import structlog

logger = structlog.get_logger("metaomix.ai.ner.scispacy")

DEFAULT_MODEL = "en_core_sci_lg"
LINKER_NAME = "umls"


@dataclass(slots=True)
class BiomedicalEntity:
    cui: str | None
    mention: str
    start: int
    end: int
    type: str
    confidence: float

    def to_dict(self) -> dict:
        return asdict(self)


_pipeline_lock = threading.Lock()
_pipeline = None


def _build_pipeline():
    import scispacy  # noqa: F401 - registers components
    import spacy
    from scispacy.linking import EntityLinker  # noqa: F401 - registers component

    logger.info("scispacy_pipeline_loading", model=DEFAULT_MODEL)
    nlp = spacy.load(DEFAULT_MODEL)
    if not nlp.has_pipe("scispacy_linker"):
        nlp.add_pipe(
            "scispacy_linker",
            config={
                "resolve_abbreviations": True,
                "linker_name": LINKER_NAME,
                "max_entities_per_mention": 1,
                "threshold": 0.85,
            },
        )
    return nlp


def _get_pipeline():
    global _pipeline
    if _pipeline is not None:
        return _pipeline
    with _pipeline_lock:
        if _pipeline is None:
            try:
                _pipeline = _build_pipeline()
            except Exception as exc:  # noqa: BLE001
                logger.warning(
                    "scispacy_pipeline_unavailable",
                    error=str(exc),
                    hint="Install with `uv sync --extra ai-extra` and "
                    "`pip install https://s3-us-west-2.amazonaws.com/ai2-s2-scispacy/releases/v0.5.5/en_core_sci_lg-0.5.5.tar.gz`",
                )
                raise
    return _pipeline


def extract_entities(
    text: str,
    *,
    types: Iterable[str] | None = None,
    min_confidence: float = 0.5,
) -> list[BiomedicalEntity]:
    if not text or not text.strip():
        return []
    nlp = _get_pipeline()
    doc = nlp(text[:500_000])  # cap pathological inputs
    out: list[BiomedicalEntity] = []
    type_filter = {t.upper() for t in (types or [])}
    for ent in doc.ents:
        if type_filter and ent.label_.upper() not in type_filter:
            continue
        kb_ents = []
        if hasattr(ent._, "kb_ents") and ent._.kb_ents:
            kb_ents = ent._.kb_ents
        cui: str | None = None
        confidence = 0.0
        if kb_ents:
            cui, confidence = kb_ents[0]
        if confidence < min_confidence and cui is not None:
            continue
        out.append(
            BiomedicalEntity(
                cui=cui,
                mention=ent.text,
                start=int(ent.start_char),
                end=int(ent.end_char),
                type=ent.label_ or "ENTITY",
                confidence=float(confidence) if cui is not None else 1.0,
            )
        )
    return out


async def extract_entities_async(
    text: str,
    *,
    types: Iterable[str] | None = None,
    min_confidence: float = 0.5,
) -> list[BiomedicalEntity]:
    import anyio

    return await anyio.to_thread.run_sync(
        lambda: extract_entities(text, types=types, min_confidence=min_confidence)
    )
