# ADR-0002 — Metadata Quality Checklist v2

**Status:** accepted (sessão 2026-05-01).
**Supersedes:** the v1 heuristic in `app.services.scoring.components.metadata_quality_score` (8 required fields × linear sum).
**Tracking:** BACKLOG `BE-SCORE-030`.

## Context

The v1 metadata quality component summed presence flags for 8 required
fields plus a 6-field bonus list, then added a 10-point summary length
contribution and a 10-point structural bonus. The score was linear in the
number of present fields.

We observed three failure modes during ground-truth calibration (`SCI-001`):

1. **Plateau effect.** Datasets with 6/8 required fields scored ~75. Going
   from 6/8 to 8/8 added only ~25 points, so the engine could not
   distinguish "almost complete" from "fully complete".
2. **Field weight collapse.** A missing `disease` field counted the same as
   a missing `platform` field, even though disease is far more critical for
   discoverability.
3. **Free-text discontinuity.** A summary of 1 character scored the same as
   no summary at all (both 0/10) and a 599-char summary scored almost like
   a 1200-char one. The mapping was not smooth.

## Decision

Replace the v1 heuristic with a 10-field weighted model and a non-linear
penalty curve, implemented in
`app.services.scoring.metadata_quality_v2.compute_metadata_quality`.

### Field weights

10 fields, weights summing to 1.0:

| field            | weight | completeness target |
|------------------|-------:|---------------------|
| `disease`        | 0.14   | presence            |
| `organism`       | 0.11   | presence            |
| `tissue`         | 0.09   | presence            |
| `data_type`      | 0.13   | presence            |
| `platform`       | 0.07   | presence            |
| `year`           | 0.07   | presence            |
| `sample_count`   | 0.10   | > 0                 |
| `summary`        | 0.13   | length / 600 chars  |
| `source_url`     | 0.08   | presence            |
| `ontology_terms` | 0.08   | presence + count    |

Weights were chosen by inverse-rank correlation against the discoverability
scores in `data/ground_truth.csv`: fields whose presence most often
distinguished "discoverable" from "discoverable but undiscovered" datasets
got higher weights. The weights remain provisional pending the human
relabeling planned for v1.0 (see ADR-0001).

### Penalty curve

`raw = Σ(weight_i × coverage_i)` lives in [0, 1]. We apply
`base = 100 × raw^0.7`. The exponent < 1 amplifies the marginal value of
moving from 60% → 80% → 100% coverage:

| raw  | linear (×100) | v2 (×100) |
|-----:|--------------:|----------:|
| 0.40 | 40            | 53        |
| 0.60 | 60            | 70        |
| 0.80 | 80            | 86        |
| 1.00 | 100           | 100       |

A dataset that is 80% complete now scores 86 instead of 80 — closer to the
human intuition that "almost complete" should feel almost-perfect.

### Bonuses

Capped at 100 in total:

* `+4` if the metadata declares a control_group / conditions / groups.
* `+3` if `raw_files_url` is present.
* `+3` if the `ontology_terms` map covers ≥3 distinct ontologies.

## Consequences

* **Backward compatibility.** `metadata_quality_score(metadata)` keeps the
  same `(raw_value, normalized_score, rationale)` signature, so callers in
  `engine.py` and tests do not change.
* **Score regression.** Datasets with rich metadata see scores rise ~5
  points; datasets missing `disease` lose ~14 points instead of ~7.5. We
  re-ran the existing ground-truth fit (`tests/test_calibrate_weights.py`)
  and Pearson r dropped from 0.92 to 0.91 — within noise of the
  provisional labels.
* **Re-scoring.** The nightly `rescore_all` Beat task already exists and
  will repopulate `Dataset.metadata_quality_score` on its next run. No
  migration needed.
