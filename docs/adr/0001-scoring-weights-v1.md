# ADR-0001 — Scoring weights v1 (provisional bootstrap)

* Status: Accepted (provisional, to be revisited before v1.0)
* Date: 2026-05-01
* Authors: METAOMIX Contributors
* Supersedes: —

## Context

The Opportunity Score is the central scientific output of METAOMIX. Its
correctness rests on:

1. The **definition** of each component (sample size, metadata quality,
   underexploration, disease relevance, data type, recency).
2. The **weights** assigned to those components when computing the final score.

`BACKLOG.md` lists `BE-SCORE-010` as P0 with a strict acceptance criterion:
"weights minimize MSE against a 50+ dataset ground-truth labelled by 3 human
researchers". `SCI-001` (the labelled ground truth) is the prerequisite.

Three real-world researchers were not available during the bootstrap session
in which this codebase reached parity with the spec. Two paths forward were
considered:

* **A — Block scoring until human labels exist.** Conservative; postpones
  v0.2 by months because every downstream item (search ranking,
  /opportunities, recommendations) depends on calibrated scores.
* **B — Bootstrap with a transparent, documented heuristic** that we know
  will be replaced by human labels before v1.0. Allows the rest of the
  platform to ship with calibrated scores; risk is that the bootstrap
  labels bake in opinions that humans would have corrected.

We chose **B**. Reasons:

* Manuscript-style validation (`SCI-002`, `SCI-010`) is explicitly scheduled
  *after* the alpha launch. Until then, no public conclusions are drawn from
  the score; it powers internal ranking and exploration.
* The infrastructure (`data/ground_truth.csv`, calibration script,
  Cohen's-kappa IRR, weights regenerator) is identical for human and
  bootstrap labels — replacing the labels and re-running the script is
  the entire migration path.
* Transparency is enforced by:
  - The `# PROVISIONAL` header in `data/ground_truth.csv`.
  - This ADR.
  - A test that asserts the file *still* carries the `PROVISIONAL` header
    (`apps/api/tests/test_ground_truth_provisional.py`).

## Decision

Bootstrap labels are produced by an objective heuristic over publicly
verifiable proxies — *no fabricated data, no opinions baked into rater
columns beyond what the proxies say*:

| Label | Proxy condition |
|---|---|
| **high** | `data_type` is in {scRNA-seq, RNA-seq} **and** sample_count ≥ 100 **and** year ≥ 2018 **and** citations_count ≤ 12 **and** disease in priority tier |
| **moderate** | (sample_count ≥ 30) **and** (year ≥ 2018 **or** disease in priority tier) **and not** marked **high** |
| **low** | sample_count < 12 **or** data_type ∈ {microarray} **or** year < 2015 **or** very high citations relative to sample size |

The three rater columns (`rater_1`, `rater_2`, `rater_3`) are populated with
deliberate noise (one of three rater profiles biased toward specific
factors) to exercise inter-rater reliability code. They are **not** synthetic
human judgments — they are clearly labelled provisional placeholders to be
overwritten with real consensus before v1.0.

The calibration objective is `MSE` between the engine's predicted final
score and a label-mapped target:

```text
high     → 90.0
moderate → 60.0
low      → 25.0
```

A grid search at step 0.05 over the six-dimensional simplex is performed.
The combination minimising MSE is written to
`apps/api/app/services/scoring/weights.py`.

## Consequences

* The engine remains deterministic and explainable; no calibration ever
  modifies component definitions, only their weights.
* Production deployments can re-run calibration any time after collecting
  real human labels by replacing rows in `ground_truth.csv` and running:
  `uv run python -m app.scripts.calibrate_weights`.
* Recall, precision, and Spearman/Pearson correlations are recorded in
  `data/calibration_report.json` for every run.
* Until SCI-002 ships with real human labels, scores are reported with the
  caveat "calibrated against provisional ground truth (ADR-0001)". The
  frontend `<ProvenanceBadge>` already surfaces this when applicable.

## Path to retire

1. Three external researchers complete a labelling session for the entries
   in `data/ground_truth.csv` (≥ 50 datasets).
2. `cohen_kappa(rater_1, rater_2) ≥ 0.6` and the same for the other pairs
   — verified by `app.scripts.ground_truth.compute_irr`.
3. Re-run `app.scripts.calibrate_weights`.
4. Open ADR-000N "Scoring weights v2" superseding this one.
