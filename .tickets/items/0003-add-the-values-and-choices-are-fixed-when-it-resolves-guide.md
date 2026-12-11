---
id: "0003"
title: Add the "values and choices are fixed when it resolves" guide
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
claimed_by: "6e06"
claimed_at: 2026-12-11T06:45:22Z
touches:
  - poc/quick-ruling/concepts.mjs
  - poc/quick-ruling/concepts.json
  - poc/quick-ruling/tests/concepts.test.mjs
  - poc/quick-ruling/README.md
slice:
ac_digest: AC1=ff62d806 AC2=b8bb316b AC3=6508a5d6 AC4=41def6e3 AC5=5061c873
---

## Problem

Players ask whether a number or choice in an effect updates later ("if another creature enters after Overwhelming Stampede resolves, does it get the bonus?", "who chooses, and when?"). The answer: information an effect needs is determined once, when the effect applies (CR 608.2h), and choices not made while casting are made as it resolves (CR 608.2d). The grader named "choices made only when an ability resolves" and "counts taken when an ability resolves" among the misses.

Measured 2026-12-11 on the blind card set v2 (`poc/quick-ruling/README.md`, Round 3): with the right cards
confirmed, the engine's evidence answers 48 of 60 questions; 8 of the 12 misses are hard questions, and the grader's
reasons for them name a small set of recurring rules concepts no single card's ruling explains. This ticket adds one
of them as a curated concept guide.

## Functional requirements

- FR1 — `poc/quick-ruling/concepts.json` gains a `locked-on-resolution` entry: a plain-language title, ordered steps a player can
  follow (targets and modes are chosen while casting; other choices are made as it resolves; numbers are counted once, as it resolves, and do not change afterwards), the CR ids it cites (CR 608.2h, CR 608.2d, CR 601.2c), and one well-known example card (Overwhelming Stampede) with a
  one-line explanation.
- FR2 — The entry's routing fires when the question's wording matches ("after it resolves", "does it update", "still get", "when is it counted", "when do they choose", "changes later"), and not otherwise.
- FR3 — Rule quotes for the entry are read from `index/rules.jsonl` by id at load time, never written into the entry
  (AGENTS.md: rule text only from the sources; never paraphrased).

## Non-functional requirements

| Dimension | Requirement for this item | How it would red | Convention |
|---|---|---|---|
| Documentation | The concept is listed in the concepts table of `poc/quick-ruling/README.md` with its key, title and cited rules | The README test in `poc/quick-ruling/tests/concepts.test.mjs` greps the table for the concept key; deleting the row reds it | `documentation-conventions.md` |

## Acceptance criteria

- [ ] AC1 — Given `concepts.json`, when the loader validates it, then the `locked-on-resolution` entry exists and every id in its `cites` (CR 608.2h, CR 608.2d, CR 601.2c) resolves in `index/rules.jsonl`; red if a cited id is misspelt or the entry is removed — `poc/quick-ruling/tests/concepts.test.mjs` "locked-on-resolution: entry valid"
- [ ] AC2 — Given the question "Overwhelming Stampede resolved, then I played another creature, does it get the bonus too?" with cards [Overwhelming Stampede], when `matchConcepts` runs, then `locked-on-resolution` is the first concept returned; red if its routing patterns are deleted or narrowed so this phrasing no longer matches — `poc/quick-ruling/tests/concepts.test.mjs` "locked-on-resolution: routes positive"
- [ ] AC3 — Given the question "Can I cast Overwhelming Stampede during combat?" with cards [Overwhelming Stampede], when `matchConcepts` runs, then `locked-on-resolution` is not returned; red if the routing is widened to fire on a timing question with no later change — `poc/quick-ruling/tests/concepts.test.mjs` "locked-on-resolution: no false route"
- [ ] AC4 — Given the `locked-on-resolution` concept is returned by `answerEvidence`, when its rule quotes are rendered, then each quote equals the text of its id in `index/rules.jsonl` character for character; red if a quote is hand-written into `concepts.json` instead of read by id — `poc/quick-ruling/tests/concepts.test.mjs` "locked-on-resolution: quotes are verbatim"
- [ ] AC5 — Given the example card in the `locked-on-resolution` entry (Overwhelming Stampede), when the loader validates it, then the name exists in `data/card_names.json`; red if the name is misspelt — `poc/quick-ruling/tests/concepts.test.mjs` "locked-on-resolution: example card exists"

## QA plan

- **Why that level:** pure functions over committed data files; no wiring outside the PoC.
- **Specific checks:** `node --test poc/quick-ruling/tests/` (the `unit` command in `.tickets/config.yml`).

## Out of scope

- Measuring the change on a blind set: that is the milestone check after all six concepts land.
- Any app UI. The PoC returns the concept in `answerEvidence`'s result; how the app shows it is a later design item.

## Notes & decisions

- 2026-12-11 queue: routed to `develop` — no surface and no open decision; the rules content is fixed by the CR and
  the example is a judgement the builder makes with the cards' Oracle text open. Mint test: no open ticket serves
  this outcome other than the concept-guide engine ticket it is blocked by, which carries the engine, not this content.
