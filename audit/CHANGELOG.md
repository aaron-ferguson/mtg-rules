# Rules update audit log

Newest first. Machine-readable history: `updates.jsonl`. Per-update rule diffs: `changes/`.

## 2026-12-05T06:56:07Z · review_resolved · trigger: manual:review

- Migrated 244 curated ids across renumbering (rules 713-733 shifted +1 after new rule 713; CR 712 chunks merged into one file); history in curated/id_moves.json
- Reviewed 8 curated references with substantive text changes: CR 603/603.3 (603.7d-f -> d-g), CR 111 (Heartwood token), CR 122 (Siege battle), CR 903 (commander deck-construction abilities), MTR 2.7 (adds Limited Championship). No curated judge data changes needed.
- Re-enriched 84 summaries (6 new, 78 changed text) with 2 agent batches: curated/parts/u2026-11-06-{a,b}.json
- Fixed tooling found during this update: layout-based hyphen repair, validator spacing tolerance, renumber detection, id migration, review only on substantive changes
- Validation: pass; enrichment missing 0, stale 0
- Tests: pass; scenario hit rate 96% (26/27)

## 2026-12-05T06:44:12Z · needs_review · trigger: manual:initial-apply

- **CR**: current 2026-08-07 · latest found 2026-11-06 · action update
- **MTR**: current 2025-04-21 · latest found 2026-02-27 · action update
- **IPG**: current 2024-09-23 · latest found 2024-09-23 · action none
- **JAR**: current 2024-09-23 · latest found 2024-08-02 · action none
- Applied **CR** 2026-08-07 → 2026-11-06 (151 added, 124 removed, 269 changed, 233 renumbered) · [report](changes/2026-11-06-CR.md) · sha256 `1429daccbe12`
- Applied **MTR** 2025-04-21 → 2026-02-27 (0 added, 0 removed, 16 changed) · [report](changes/2026-02-27-MTR.md) · sha256 `a627fb8c8568`
- 🔎 Review: `curated/infractions.json` cites `CR 732` (text changed)
- 🔎 Review: `curated/infractions.json` cites `CR 733` (text changed)
- 🔎 Review: `curated/infractions.json` cites `MTR 2.7` (text changed)
- 🔎 Review: `curated/bridges.json` cites `CR 731` (text changed)
- 🔎 Review: `curated/bridges.json` cites `CR 732` (text changed)
- 🔎 Review: `curated/bridges.json` cites `CR 733` (text changed)
- 🔎 Review: `tests/scenarios.json` cites `CR 508.1` (text changed)
- 🔎 Review: `tests/scenarios.json` cites `CR 732.4` (text moved to CR 733.4)
- Validation: FAIL; enrichment missing 6, stale 118
- Tests: pass; scenario hit rate 96% (26/27)

