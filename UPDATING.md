# Updating to a new rules release

Wizards updates the Comprehensive Rules with most set releases, and the MTR/IPG/JAR a few times a year.
Latest documents: <https://magic.wizards.com/en/rules> (CR) and <https://wpn.wizards.com/en/rules-documents> (MTR, IPG, JAR).

1. **Add the PDF** to `sources/` named `<DOC>_<YYYY-MM-DD>.pdf` (`CR_`, `MTR_`, `IPG_`, `JAR_`), and delete the old one
   (git history keeps it). The build uses the newest file per prefix.
2. **Build:** `make build`. If parsing fails, the error names the heading or rule that did not match. Fix the parser
   in `scripts/` for the new formatting quirk. Never edit the output.
3. **Validate:** `make validate`.
   - `[fidelity]` must pass. A large missing/extra count means the parser dropped or duplicated text.
   - `[curated] unknown id` means curated data points at a rule that was removed or renumbered. Update `curated/*.json`.
   - `[enrichment] missing/stale` lists files whose text changed or that are new.
4. **Re-enrich only what changed:** write a manifest of the listed ids (`[{id, path}]`) and run an agent per batch with
   `curated/ENRICHMENT_SPEC.md`. Agents write `curated/parts/<batch>.json`. Then run `make merge build validate`.
5. **Review the diff:** `git diff --stat`, then skim the rule files that changed. The diff of `comprehensive-rules/` *is*
   the rules changelog for the release.
6. **Test:** `make test`. The judge-scenario hit rate must stay ≥ 85%. If a scenario's expected rule was renumbered, update `tests/scenarios.json`.
7. Update the effective dates in the root `README.md` table, then commit as `Update CR to YYYY-MM-DD`.

Tip: Wizards also publishes the CR as a `.txt` file. The parser currently reads the PDF. If formatting issues pile up,
switching CR input to the TXT would remove the line-wrap and hyphenation handling entirely.
