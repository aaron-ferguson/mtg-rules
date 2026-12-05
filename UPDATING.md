# Updating to a new rules release

## Automated (default)

`.github/workflows/update-rules.yml` runs on the 3rd of every month and can be run manually
(GitHub → Actions → **update-rules** → *Run workflow*, or `gh workflow run update-rules [-f dry_run=true] [-f doc=CR]`).
Locally: `python3 scripts/update_rules.py --dry-run` (check only) or `python3 scripts/update_rules.py` (apply, no git).

The job finds the current document links on magic.wizards.com/en/rules (CR) and wpn.wizards.com/en/rules-documents
(MTR, IPG). The JAR isn't linked from any Wizards page, so the job also checks the judges' blog and tries likely
filenames near other release dates. It then downloads anything newer, verifies the effective date inside the PDF,
rebuilds, validates, runs the tests and records the run:

| Outcome | What happens |
|---|---|
| `no_change` | Audit entry committed to `main` |
| `updated` | New sources and regenerated files committed to `main`; an issue is opened if summaries need re-enrichment |
| `needs_review` | Pushed to a `rules-update/…` branch with a PR. Happens when validation or tests fail, **or when curated judge data (`infractions.json`, `bridges.json`, `tests/scenarios.json`) cites a rule whose text changed, moved or disappeared** |
| `build_failed` | Nothing applied (sources rolled back); issue opened with the build log |
| `discovery_failed` | Issue opened, e.g. a Wizards page changed layout |

**Audit trail** (`audit/`): `CHANGELOG.md` is the human log, newest first. `updates.jsonl` has one JSON record per run,
including URLs, SHA-256 hashes, old/new versions, diff counts, validation, tests and problems.
`changes/<date>-<DOC>.md` lists the added, removed, changed and **renumbered** rules for each update.

Renumbering is the main risk to judge rulings: when Wizards inserts a rule, later rules shift
(e.g. 2026-11-06 moved *Taking Shortcuts* from 732 to 733). Ids stay valid but point at different text,
so the job handles them in two steps:
- **Migration** (`scripts/migrate_ids.py`, run automatically): rules whose text is identical but whose id changed,
  rule headings matched by title, subrules that moved *and* were reworded (≥85% similar, same parent rule, mutual
  best match, or the near-identical sibling in the expected position), and re-split file chunks are rewritten in every
  curated file in one simultaneous pass. Near misses are not migrated; if curated data cites one, the run goes to review. The result is recorded in `curated/id_moves.json`. A migration is not idempotent, so the script refuses to
  apply one twice.
- **Review**: a curated reference is flagged only when the text it cites actually changed, ignoring renumbered
  cross-references inside rule text.

## Manual steps (what the job automates, plus follow-up)

Wizards updates the Comprehensive Rules with most set releases, and the MTR/IPG/JAR a few times a year.
Latest documents: <https://magic.wizards.com/en/rules> (CR) and <https://wpn.wizards.com/en/rules-documents> (MTR, IPG, JAR).

1. **Add the PDF** to `sources/` named `<DOC>_<YYYY-MM-DD>.pdf` (`CR_`, `MTR_`, `IPG_`, `JAR_`), and delete the old one
   (git history keeps it). The build uses the newest file per prefix.
2. **Build:** `make build`. If parsing fails, the error names the heading or rule that did not match. Fix the parser
   in `scripts/` for the new formatting quirk. Never edit the output.
3. **Validate:** `make validate`.
   - `[fidelity]` must pass. A large missing/extra count means the parser dropped or duplicated text.
   - `[curated] unknown id` means curated data points at a rule that was removed or renumbered. Run
     `git show HEAD:index/rules.jsonl > /tmp/old.jsonl && python3 scripts/migrate_ids.py /tmp/old.jsonl` (the job does
     this automatically), then fix anything left by hand.
   - `[enrichment] missing/stale` lists files whose text changed or that are new.
   - `ipg_adjustments.json … missing from IPG text` means a new IPG reworded an upgrade/downgrade: update `curated/ipg_adjustments.json` from the new text.
4. **Re-enrich only what changed:** write a manifest of the listed ids (`[{id, path}]`) and run an agent per batch with
   `curated/ENRICHMENT_SPEC.md`. Agents write `curated/parts/<batch>.json`. Then run `make merge build validate`.
5. **Review the diff:** `git diff --stat`, then skim the rule files that changed. The diff of `comprehensive-rules/` *is*
   the rules changelog for the release.
6. **Test:** `make test` and `make cases` (validation cases citing changed rules are flagged in `validation/REVIEW.md`).
   The judge-scenario hit rate must stay ≥ 85%. Scenario ids are migrated automatically when rules are renumbered.
7. Update the effective dates in the root `README.md` table, then commit as `Update CR to YYYY-MM-DD`.

Tip: Wizards also publishes the CR as a `.txt` file. The parser currently reads the PDF. If formatting issues pile up,
switching CR input to the TXT would remove the line-wrap and hyphenation handling entirely.
