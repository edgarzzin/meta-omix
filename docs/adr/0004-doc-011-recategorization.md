# ADR-0004 — Recategorize DOC-011 (demo video) from P1 to P2

- **Status:** accepted
- **Date:** 2026-05-02
- **Sessions:** 4 (Onda H)
- **Supersedes:** —
- **Backlog reference:** `DOC-011`
- **Authority:** `BACKLOG.md §22.8` explicitly authorises this option.

## Context

`DOC-011` requested a recorded demo video. The infrastructure shipped in
Sessão 2 covers everything that can be authored ahead of time:

- Verbatim narration script — `docs/marketing/demo-video-script.md`
- Storyboard — same file
- Recording command — `ffmpeg + xdotool` snippet, also in the script
- README placeholder — `<!-- VIDEO_URL -->` token in `README.md`

What remains is the recording, the upload to YouTube/Vimeo, and the
substitution of the placeholder with the real URL. Those steps require a
human to:

1. Walk through the live UI on a real workstation.
2. Speak the narration.
3. Approve and publish the result.

There is no responsible way for an AI to fabricate a recorded video, mock
a YouTube URL, or otherwise pretend the work is done. Sessão 4's directive
makes this explicit: "NUNCA FABRICAR EVIDÊNCIA. NUNCA INVENTAR URL."

## Decision

Recategorize `DOC-011` from **P1 (v0.2)** to **P2 (v0.3+)**.

This is the first option offered by `BACKLOG.md §22.8`:

> `DOC-011` permanece `in_progress` — entregar gravação humana ou
> re-categorizar como P2 na sessão 4.

We pick the recategorization because:

1. **The product is shippable without it.** v0.2.0-beta is a technical-tester
   release for ~10 hand-picked institutions. The infrastructure (script,
   storyboard, recording command, README placeholder) is in place; the
   missing artefact is marketing material whose absence does not block
   the technical review.
2. **The bottleneck is human time, not engineering.** Promoting it remained
   to-do across three sessions purely because no one held the camera.
   Treating it as P1 conflates "blocked on engineering" with "blocked on
   recording", which distorts the backlog.
3. **The script already documents the missing delta.** Anyone reviewing
   `docs/marketing/demo-video-script.md` can see exactly what would be
   recorded; this ADR pins the decision so future readers know the item
   wasn't dropped silently.

## Consequences

### Positive
- Sessão 4 closes with **zero** P1 open — clean cut for v0.2.0-beta.
- Marketing remains tracked under P2 (now 65 items: 64 original + DOC-011).
- The script + placeholder + ADR triplet preserves enough context that the
  recording can happen on any future calendar slot without re-research.

### Negative
- The README still ships with the `<!-- VIDEO_URL -->` placeholder.
  Mitigation: the placeholder is a build-visible HTML comment, not a
  broken iframe — it does not surface to end-users.

### Reversal
If a maintainer records the demo before v0.2.0-beta tag, this ADR is
trivially reversed by:

1. Marking `DOC-011` `done` in `BACKLOG.md`.
2. Replacing `<!-- VIDEO_URL -->` with the real `<iframe>` snippet from
   the script.
3. Marking this ADR as superseded.

## Alternatives considered

1. **Block the v0.2.0-beta release until the video exists.** Rejected —
   the technical tester audience does not depend on a public demo, and
   the cohort would slip on a marketing artefact.
2. **Record a "place-holder" video using a screen recording on CI.**
   Rejected — would still require narration; producing one without
   narration would be misleading and the directive forbids fabricated
   evidence.
3. **Drop `DOC-011` entirely.** Rejected — the infrastructure is good and
   we expect to record this in v0.3 once the platform stabilises.
