# MTG Rules for AI

The official rules of *Magic: The Gathering*, split into small, verbatim, cross-linked files
with indexes, so AI tools can find exact rules, card interactions and judge procedures
quickly and cheaply. Includes an [MCP server](mcp/README.md) with Scryfall card lookups.

| Document | Folder | Effective | Use it for |
|---|---|---|---|
| Comprehensive Rules (CR) | [comprehensive-rules/](comprehensive-rules/README.md) | 2026-08-07 | How the game works: every game rule, keyword and glossary term |
| Magic Tournament Rules (MTR) | [tournament-rules/](tournament-rules/README.md) | 2025-04-21 | Tournament procedure at **all** RELs: communication, shortcuts, proxies, formats, banned lists |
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
- **Via MCP**: `get_rule`, `search_rules`, `define`, `get_keyword`, `related`, `toc`, `get_infraction`, `get_card` and the `judge_ruling` prompt. See [mcp/README.md](mcp/README.md).

## Layout

```
sources/                     official PDFs (inputs)
comprehensive-rules/         GENERATED: section → rule → file; long rules split; one file per keyword
tournament-rules/            GENERATED: MTR, one file per subsection, appendices/
infraction-procedure-guide/  GENERATED: IPG, one file per infraction (penalty in front-matter)
judging-regular-rel/         GENERATED: JAR, one file per common issue
index/                       GENERATED: machine-readable lookups (see index/README.md)
curated/                     hand- and agent-written metadata: summaries, tags, aliases, infractions, bridges
scripts/                     build.py, validate.py, merge_curated.py (+ parsers)
mcp/                         TypeScript MCP server
tests/scenarios.json         judge/rules scenarios with expected citations (search regression + eval set)
```

Every content file has YAML front-matter (`id`, `title`, `source` with effective date, `rel`, `penalty`, `summary`, `tags`)
and ends with **See also** links to the rules it cites. Files are capped at ~4k tokens (most are under 1k).

## Quality

`make all` merges enrichment, rebuilds, validates and runs the tests. CI runs validation and tests on every push.
- **Fidelity**: generated text is compared word-for-word with a second, independent PDF extraction (CR: 165,434 words; the only difference is the word "Glossary" in a heading).
- **Structure**: every heading is checked against each document's table of contents; the build fails loudly if a new PDF breaks parsing.
- **Links, ids, sizes**: all relative links resolve; ids are unique; curated data may only reference existing ids.
- **Enrichment drift**: each summary stores a hash of the text it describes; `validate.py` lists summaries that are missing or stale after a rules update.
- **Search regression**: `tests/scenarios.json` must keep ≥85% of expected citations in the top results (currently 26/27).

Updates are automated: a monthly job (also runnable manually) checks Wizards for new versions of all four
documents, applies them, and records every run in [audit/](audit/CHANGELOG.md). See [UPDATING.md](UPDATING.md).

## Notes

Summaries, tags and aliases are navigation aids written by AI and are **not** rules text. Always cite the verbatim rule.
Magic: The Gathering and its rules documents are © Wizards of the Coast. This is an unofficial fan project, not affiliated with or endorsed by Wizards of the Coast.
Card data from [Scryfall](https://scryfall.com).
