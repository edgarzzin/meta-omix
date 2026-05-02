# Scoring Reference

This document describes the two scientific scores METAOMIX computes for every dataset.

## 1. Opportunity Score (v1)

A weighted sum over six components. Each component returns a value in `[0, 100]` plus a textual rationale. Final score is also in `[0, 100]`.

```
Opportunity =
    0.25 · Sample
  + 0.25 · Metadata
  + 0.20 · Underexploration
  + 0.15 · Disease
  + 0.10 · DataType
  + 0.05 · Recency
```

Source of truth: `apps/api/app/services/scoring/engine.py`, `apps/api/app/services/scoring/components.py`, `apps/api/app/services/scoring/weights.py`.

### Components

| Component | Range | Rationale |
|---|---|---|
| **Sample** | 0..100 | Larger sample sizes are easier to power statistically. |
| **Metadata** | 0..100 | Required + bonus fields, summary length, control groups, links. |
| **Underexploration** | 0..100 | Few citations + few derived papers + age vs expected attention. |
| **Disease** | 0..100 | Priority-area lookup (oncology, neurodegeneration, …). |
| **DataType** | 0..100 | Tier ranking (scRNA-seq > RNA-seq > microarray). |
| **Recency** | 0..100 | Sweet-spot 1–3 years; falls off both tails. |

The score is fully **explainable**: each component preserves `raw_value`, `normalized_score`, `weighted_contribution`, and a `rationale` string. The final score history is persisted in `score_breakdowns` (one row per scoring run).

## 2. Reanalysis Difficulty Score

Independent of opportunity. Higher score = harder to reanalyse. **Not** part of the opportunity weighting; surfaced as a separate signal.

```
Difficulty =
    0.20 · Size
  + 0.25 · Availability
  + 0.20 · Design
  + 0.15 · Batch
  + 0.20 · Technology
```

Source of truth: `apps/api/app/services/scoring/difficulty.py`.

### Components

| Component | Effect |
|---|---|
| **Size** | Raw bytes / GiB. Tiered: ≤1GiB easy, 1–10GiB moderate, 10–50GiB harder, 50GiB+ hard, 1TiB+ very hard. |
| **Availability** | Processed data published reduces difficulty. Raw-only adds a penalty. Nothing flagged is the worst. |
| **Design** | Explicit control/treatment groups reduce difficulty; missing groups add penalty. |
| **Batch** | Multi-platform or declared batches add a penalty. |
| **Technology** | scRNA-seq (75) > spatial (80) > bulk RNA-seq (45) > microarray (25). |

Bands: `[0, 40)` easy, `[40, 70)` moderate, `[70, 100]` hard.

## 3. Determinism and reproducibility

- All scoring is deterministic: identical metadata input → identical score (no LLM, no randomness).
- Component implementations are pure functions; no global state, no IO.
- Tests in `apps/api/tests/test_scoring_engine.py` and `tests/test_difficulty.py` enforce bounds and invariants.

## 4. Calibration

The default weights ship from human-judgment heuristics. For periodic recalibration against a labelled `data/ground_truth.csv`:

```bash
docker compose exec api uv run python -m app.scripts.calibrate_weights \
    --ground-truth data/ground_truth.csv \
    --output apps/api/app/services/scoring/weights.py
```

See `docs/adr/0001-scoring-weights-v1.md` for the methodology and limitations of the current bootstrap calibration.
