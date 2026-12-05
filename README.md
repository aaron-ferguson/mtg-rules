# MTG Rules for AI

The official rules of *Magic: The Gathering*, split into small, verbatim, cross-linked files
with indexes, so AI tools can find exact rules, card interactions and judge procedures
quickly and cheaply. Includes an [MCP server](mcp/README.md) with Scryfall card lookups.

| Document | Folder | Effective | Use it for |
|---|---|---|---|
| Comprehensive Rules (CR) | [comprehensive-rules/](comprehensive-rules/README.md) | 2026-11-06 | How the game works: every game rule, keyword and glossary term |
| Magic Tournament Rules (MTR) | [tournament-rules/](tournament-rules/README.md) | 2026-02-27 | Tournament procedure at **all** RELs: communication, shortcuts, proxies, formats, banned lists |
| Judging at Regular REL (JAR) | [judging-regular-rel/](judging-regular-rel/README.md) | 2024-09-23 | **Fixing errors at casual events** (FNM, prereleases, store play) |
| Infraction Procedure Guide (IPG) | [infraction-procedure-guide/](infraction-procedure-guide/README.md) | 2024-09-23 | Infractions and penalties at **Competitive/Professional** REL only |

Source PDFs are in [sources/](sources/). Rule text is copied verbatim by script and checked word-for-word
against an independent extraction (see [Quality](#quality)).

## Finding things (agents start with [AGENTS.md](AGENTS.md))

- **By rule number**: `grep -rn '\*\*702.19c\*\*' comprehensive-rules`, or look up the id in `index/rules.jsonl`.
- **By keyword**: `index/keywords.json` → one file per keyword under `comprehensive-rules/7-additional-rules/70{1,2}-*/`.
- **By term**: [glossary](comprehensive-rules/glossary/README.md) or `index/glossary.json`.
- **By topic or phrase**: every folder has a README table with a one-line summary per file; `index/aliases.json` maps player phrasing ("summoning sickness", "drew an extra card") to rule ids.
- **Judge calls**: `index/infractions.json` maps situations to the JAR remedy (Regular REL), the IPG infraction (Competitive) and the related CR/MTR rules.
- **Citations from older sources**: rule numbers shift when Wizards inserts rules (2026-11-06 moved *Taking Shortcuts* from 732 to 733). `index/id_moves.json` records every renumbering; the MCP `get_rule(id, as_of)` translates an old citation to the current rule.
- **Via MCP**: `get_rule`, `search_rules`, `define`, `get_keyword`, `related`, `toc`, `get_infraction`, `check_ruling_scope`, `get_card` and the `judge_ruling` prompt. See [mcp/README.md](mcp/README.md).

## Layout

```
sources/                     official PDFs (inputs)
comprehensive-rules/         GENERATED: section → rule → file; long rules split; one file per keyword
tournament-rules/            GENERATED: MTR, one file per subsection, appendices/
infraction-procedure-guide/  GENERATED: IPG, one file per infraction (penalty in front-matter)
judging-regular-rel/         GENERATED: JAR, one file per common issue
index/                       GENERATED: machine-readable lookups (see index/README.md)
curated/                     hand- and agent-written metadata: summaries, tags, aliases, infractions, bridges, id_moves
scripts/                     build, validate, merge_curated, update_rules, migrate_ids, check_cases (+ parsers)
mcp/                         TypeScript MCP server
tests/scenarios.json         judge/rules scenarios with expected citations (search regression + eval set)
validation/                  cases compared with judge rulings from approved sources; REVIEW.md lists conflicts
audit/                       log of every rules-update run and per-update rule diffs
reference/                   project reference docs (hand-written): competitive landscape
```

Every content file has YAML front-matter (`id`, `title`, `source` with effective date, `rel`, `penalty`, `summary`, `tags`)
and ends with **See also** links to the rules it cites. Files are capped at ~4k tokens (most are under 1k).

**Stable interface.** Refer to rules by **official id plus effective date** (`CR 733.4`, Comprehensive Rules effective
2026-11-06), or through the MCP server. File paths contain rule numbers (`733-taking-shortcuts.md`) and change when
Wizards renumbers, so don't store them long-term. Ids are carried across renumberings by `index/id_moves.json`.

## Quality

`make all` merges enrichment, rebuilds, validates and runs the tests. CI runs validation and tests on every push.
- **Fidelity**: generated text is compared word-for-word with a second, independent PDF extraction (CR: ~167k words; the only difference is the word "Glossary" in a heading).
- **Structure**: every heading is checked against each document's table of contents; the build fails loudly if a new PDF breaks parsing.
- **Links, ids, sizes**: all relative links resolve; ids are unique; curated data may only reference existing ids.
- **Enrichment drift**: each summary stores a hash of the text it describes; `validate.py` lists summaries that are missing or stale after a rules update.
- **Search regression**: `tests/scenarios.json` must keep ≥85% of expected citations in the top results (currently 26/27).
- **Renumbering**: when a rules update shifts ids, curated data is migrated automatically (identical text, matching titles, or ≥85% similar text in the expected place) and every move is recorded; near misses go to review.
- **REL scoping**: the rules are the same at every REL; only the consequences differ. Tests check every curated judge situation at Regular, Competitive and Professional: Regular gets the JAR fix (a Game Loss only for repeated behaviour, Disqualification only for Serious Problems, quoted from the JAR), and Competitive and Professional get the IPG penalty. `check_ruling_scope` applies the same check to any drafted ruling. At Competitive/Professional it also checks that any penalty other than the base one is an upgrade or downgrade the IPG lists (`curated/ipg_adjustments.json`, quoted from the IPG; validation fails if the IPG wording changes) and that the ruling states its condition. It is regression-tested on 30 model-written rulings (`tests/rel_rulings.jsonl`) that were reviewed by hand.
- **Judge-ruling validation**: `validation/` compares our answers with rulings from approved credentialed sources. Reddit and other unvalidated sources are rejected by the checker. Disagreements are listed in `validation/REVIEW.md` for human review, never auto-applied.

Updates are automated: a monthly job (also runnable manually) checks Wizards for new versions of all four
documents, applies them, and records every run in [audit/](audit/CHANGELOG.md). See [UPDATING.md](UPDATING.md).

## Notes

Summaries, tags and aliases are navigation aids written by AI and are **not** rules text. Always cite the verbatim rule.
Magic: The Gathering and its rules documents are © Wizards of the Coast. This is an unofficial fan project, not affiliated with or endorsed by Wizards of the Coast.
Card data from [Scryfall](https://scryfall.com).
