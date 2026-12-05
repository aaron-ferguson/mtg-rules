# Instructions for AI agents using this repository

## Answering rules questions (read-only use)

1. **Pick the document.** Game mechanics → Comprehensive Rules (CR). Tournament procedure → MTR (all RELs).
   Fixing a mistake at a casual event → JAR. Penalties at Competitive/Professional REL → IPG.
   If an event's REL is unknown and it is a store/casual event, assume **Regular REL** and say so.
   At Regular REL, IPG penalties do **not** apply.
2. **Locate cheaply.** Do not read whole documents. In order of preference:
   - an exact id: `grep '"id": "CR 702.19c"' index/rules.jsonl` (one JSON line with text and path);
   - a keyword: `index/keywords.json`; a term: `index/glossary.json`; a phrase: `index/aliases.json`;
   - a judge situation: `index/infractions.json`. Consequences depend on the REL, the rules don't: Regular → JAR fix and
     education (a Game Loss only for repeated behaviour, Disqualification only for Serious Problems); Competitive and
     Professional → the IPG penalty. MCP: `get_infraction` then `check_ruling_scope`;
   - browse: the folder `README.md` tables (one summary per file), then open one leaf file.
3. **Read the verbatim text** of every rule you rely on. Summaries, tags and aliases are navigation hints, not rules.
4. **Cite** as `CR 702.19c`, `MTR 3.4`, `IPG 2.1`, `JAR Common Issues: missed-trigger`, with the effective date
   from the file's `source:` front-matter (or `index/versions.json`). Rule numbers change between versions, so an id
   without a date is ambiguous. For a citation taken from an older source, translate it first: MCP
   `get_rule(id, as_of="YYYY-MM-DD")`, or `index/id_moves.json`.
5. **Card questions** need the card's Oracle text (CR 108.1). Use the MCP `get_card` tool (Scryfall), and don't rely on memory.
6. If the documents do not cover something, say so. Never invent rule numbers or quotes.

## Changing this repository (maintainers and coding agents)

- **Never hand-edit generated folders**: `comprehensive-rules/`, `tournament-rules/`, `infraction-procedure-guide/`,
  `judging-regular-rel/`, `index/`. Change `scripts/` (structure, formatting) or `curated/` (metadata) and run `make build`.
- Rule text comes only from `sources/*.pdf`. Do not paraphrase, correct typos in, or "fix" rule text.
- Agent enrichment goes in `curated/parts/<batch>.json` following [curated/ENRICHMENT_SPEC.md](curated/ENRICHMENT_SPEC.md),
  then `make merge build`.
- `curated/ipg_adjustments.json` lists every IPG penalty upgrade/downgrade, anchored to the sentence that states it; `make validate` fails if the IPG wording changes. Review it with each new IPG.
- `curated/infractions.json` and `curated/bridges.json` are hand-curated and affect judge rulings. Change them deliberately and
  add or adjust a scenario in `tests/scenarios.json` when you do.
- Rule renumbering is handled by `scripts/migrate_ids.py` (run by the update job; history in `curated/id_moves.json`).
  Never re-run a migration by hand for versions already recorded; the script refuses.
- Validation against outside rulings follows [validation/README.md](validation/README.md): only sources listed in
  `validation/sources.json` (never Reddit or other unvalidated sources), cases restated in our own words, and every
  disagreement raised to the owner. Never "fix" rules data because an outside source disagrees.
- Before committing: `make all` (merge, build, validate, test) and `make check` (no uncommitted generated drift).
- Updating to a new rules release: follow [UPDATING.md](UPDATING.md).
