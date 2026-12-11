---
id: "0005"
title: Add the "what a copy keeps" guide
type: feature
next: develop
status: in-progress
qa_level: unit
close_by: develop
qa_manual:
size: s
created: 2026-12-11
source: user
parent:
blocked_by: ["0001"]
relates: []
expects:
- poc/quick-ruling/concepts.json
- poc/quick-ruling/tests/concepts.test.mjs
- poc/quick-ruling/README.md
claimed_by: "c603"
claimed_at: 2026-12-11T06:46:37Z
touches:
  - poc/quick-ruling/concepts.json
  - poc/quick-ruling/tests/concepts.test.mjs
  - poc/quick-ruling/README.md
slice:
ac_digest: AC1=cd5c6748 AC2=3dcac4da AC3=4db7afeb AC4=e1e3ac1a AC5=06d47859
---

## Problem

Players ask what a copy gets: counters, auras, +1/+1 bonuses, whether a copy of a transformed card is transformed, whether a spell copy keeps X and targets. The answer: a copy takes only the copiable values (printed text, as changed by other copy effects) and, for a spell, the choices made when it was cast (CR 707.2); counters, auras and other effects are not copied; a double-faced permanent is copied as its face that is up (CR 707.8); a spell copy is not cast (CR 707.10). The grader named "a copied transform ability resolving first" among the misses.

Measured 2026-12-11 on the blind card set v2 (`poc/quick-ruling/README.md`, Round 3): with the right cards
confirmed, the engine's evidence answers 48 of 60 questions; 8 of the 12 misses are hard questions, and the grader's
reasons for them name a small set of recurring rules concepts no single card's ruling explains. This ticket adds one
of them as a curated concept guide.

## Functional requirements

- FR1 — `poc/quick-ruling/concepts.json` gains a `what-copies-keep` entry: a plain-language title, ordered steps a player can
  follow (a copy gets the original's printed characteristics, not its counters, auras or pumps; a spell copy keeps X, modes and targets (which may be changed if the effect says so) and is not cast), the CR ids it cites (CR 707.2, CR 707.8, CR 707.10), and one well-known example card (Clone) with a
  one-line explanation.
- FR2 — The entry's routing fires when the question's wording matches ("copy", "copies", "clone", "does it keep", "counters", "transformed"), or one of the cards' Oracle text contains "copy", and not otherwise.
- FR3 — Rule quotes for the entry are read from `index/rules.jsonl` by id at load time, never written into the entry
  (AGENTS.md: rule text only from the sources; never paraphrased).

## Non-functional requirements

| Dimension | Requirement for this item | How it would red | Convention |
|---|---|---|---|
| Documentation | The concept is listed in the concepts table of `poc/quick-ruling/README.md` with its key, title and cited rules | The README test in `poc/quick-ruling/tests/concepts.test.mjs` greps the table for the concept key; deleting the row reds it | `documentation-conventions.md` |

## Acceptance criteria

- [ ] AC1 — Given `concepts.json`, when the loader validates it, then the `what-copies-keep` entry exists and every id in its `cites` (CR 707.2, CR 707.8, CR 707.10) resolves in `index/rules.jsonl`; red if a cited id is misspelt or the entry is removed — `poc/quick-ruling/tests/concepts.test.mjs` "what-copies-keep: entry valid"
- [ ] AC2 — Given the question "My Clone copies their creature that has three +1/+1 counters, does my Clone get the counters?" with cards [Clone], when `matchConcepts` runs, then `what-copies-keep` is the first concept returned; red if its routing patterns are deleted or narrowed so this phrasing no longer matches — `poc/quick-ruling/tests/concepts.test.mjs` "what-copies-keep: routes positive"
- [ ] AC3 — Given the question "Can I cast Clone at instant speed?" with cards [Clone], when `matchConcepts` runs, then `what-copies-keep` is not returned; red if the routing is widened to fire on a timing question with no copying in it — `poc/quick-ruling/tests/concepts.test.mjs` "what-copies-keep: no false route"
- [ ] AC4 — Given the `what-copies-keep` concept is returned by `answerEvidence`, when its rule quotes are rendered, then each quote equals the text of its id in `index/rules.jsonl` character for character; red if a quote is hand-written into `concepts.json` instead of read by id — `poc/quick-ruling/tests/concepts.test.mjs` "what-copies-keep: quotes are verbatim"
- [ ] AC5 — Given the example card in the `what-copies-keep` entry (Clone), when the loader validates it, then the name exists in `data/card_names.json`; red if the name is misspelt — `poc/quick-ruling/tests/concepts.test.mjs` "what-copies-keep: example card exists"

## QA plan

- **Why that level:** pure functions over committed data files; no wiring outside the PoC.
- **Specific checks:** `node --test poc/quick-ruling/tests/` (the `unit` command in `.tickets/config.yml`).

## Out of scope

- Measuring the change on a blind set: that is the milestone check after all six concepts land.
- Any app UI. The PoC returns the concept in `answerEvidence`'s result; how the app shows it is a later design item.

## Notes & decisions

- 2026-12-11 develop: FR2 says the question words OR a copy card route it, but AC3 (Clone at instant speed) would then route. Built as copy words in the question or Oracle AND a keep-type word in the question; AC3 governs.

- 2026-12-11 queue: routed to `develop` — no surface and no open decision; the rules content is fixed by the CR and
  the example is a judgement the builder makes with the cards' Oracle text open. Mint test: no open ticket serves
  this outcome other than the concept-guide engine ticket it is blocked by, which carries the engine, not this content.
