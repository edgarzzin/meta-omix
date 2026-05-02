# METAOMIX demo video — production script (DOC-011)

> **Target length:** 2 min 45 s.
> **Target audience:** computational biologists, bioinformatics core
> facility leads, evidence-synthesis researchers.
> **Tone:** quietly confident, scientific, not hypey.
> **Recording medium:** OBS Studio at 1920×1080 @ 30 fps, system audio
> off, narration captured via XLR mic, post in Davinci Resolve.

This document is the **infrastructure** for the demo: the storyboard,
narration script, recording checklist, render command, and the
README/landing-page embed snippet. The actual recording must be done by
a human (BACKLOG `DOC-011` is therefore `in_progress` until the URL is
substituted in `README.md`).

---

## 1. Pre-flight checklist

- [ ] Fresh Compose stack: `docker compose down -v && docker compose up -d`.
- [ ] Pre-seed datasets:
      `docker compose exec api uv run metaomix-cli ingest geo --term "alzheimer transcriptomics" --max 25` (gives ~12 GSEs with citations).
- [ ] Pre-pull model: `docker compose exec ollama ollama pull qwen2.5:7b`.
- [ ] Browser: clean Chromium profile, 1440×900, devtools closed.
- [ ] OBS scenes: `landing`, `search`, `dataset`, `report`, `settings`.
- [ ] Hide system clock, disable notifications.
- [ ] Capture two takes; pick best.

## 2. Storyboard + narration

| # | Scene                | Length | Narration (verbatim)                                                                                                                                        | On-screen                                                                                  |
|--:|----------------------|-------:|-------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| 1 | landing.png hero     | 0:00–0:08 | "Tens of thousands of biological datasets sit on public archives. Most are barely reanalysed."                                                          | METAOMIX home, score histogram in the background.                                          |
| 2 | search/?q=alzheimer  | 0:08–0:30 | "METAOMIX scores every dataset by sample size, metadata quality, citation gap, disease relevance, data type, and recency — six components, calibrated against ground truth." | Scroll the search results; focus on ScoreRadial sub-arcs.                                  |
| 3 | dataset/[id]         | 0:30–1:05 | "Open any dataset to see the breakdown. The radial shows where the opportunity comes from. The Reanalysis Difficulty score on the right tells you how hard a reanalysis would be — sample heterogeneity, raw data availability, format friction." | Hover the sub-arcs, pan the score breakdown card.                                          |
| 4 | dataset/[id] tab "Similar" | 1:05–1:30 | "PubMedBERT embeddings let us pull semantically related papers — not just citers — so you see who else might benefit from this data." | Click the Semantic neighbours tab.                                                         |
| 5 | dataset/[id] generate report | 1:30–2:00 | "Generate a 3-paragraph narrative explanation. Every word carries provenance: provider, model, seed, prompt hash. Click the badge to audit it." | Click "Generate report"; show the ProvenanceBadge popover.                                 |
| 6 | settings/byok        | 2:00–2:25 | "All AI is opt-in. METAOMIX defaults to a local Ollama model. Bring your own keys for Anthropic, OpenAI, Mistral, Gemini, AWS Bedrock, Azure or Cohere — every key stays AES-encrypted on your disk." | Quick walk through Settings → Providers; tap "Test connection" on a provider.            |
| 7 | terminal             | 2:25–2:40 | "Everything runs locally with one command. No cloud dependency, no telemetry, full data sovereignty." | Terminal: `docker compose up -d` + browser opening.                                        |
| 8 | call-to-action       | 2:40–2:45 | "Get started at metaomix.org."                                                                                                                            | Logo + URL.                                                                                |

## 3. Recording command (OBS or ffmpeg)

For a head-less reproducible recording (CI-friendly), use ffmpeg + xdotool:

```bash
ffmpeg -f x11grab -framerate 30 -video_size 1920x1080 -i :0.0+0,0 \
       -f pulse -i default \
       -c:v libx264 -preset medium -crf 18 \
       -c:a aac -b:a 192k \
       -movflags +faststart demo-raw.mp4
```

Trim and add captions in Resolve or Shotcut. Export final at H.264 1080p
≤ 30 MB so YouTube/Vimeo do not re-transcode aggressively.

## 4. Embedding the result

Once uploaded, swap the placeholder in the repository README:

```markdown
<!-- VIDEO_URL -->
[![METAOMIX demo video](docs/marketing/demo-thumbnail.png)](https://www.youtube.com/watch?v=REPLACE_ME)
<!-- /VIDEO_URL -->
```

In `apps/docs/docs/getting-started.md` add a `<video>` tag pointing to
the same URL above the "Prerequisites" section.

## 5. Backlog status

`DOC-011` stays `in_progress` until the placeholder is replaced. The
infrastructure (script, storyboard, recording command, embed snippet) is
delivered as of this commit. Marking `done` is contingent on a human
recording + uploading the final cut.
