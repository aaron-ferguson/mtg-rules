---
id: "0002"
title: Add the "who chooses the order of replacement effects" guide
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
claimed_by: "dev-1796971419"
claimed_at: 2026-12-11T06:43:39Z
touches:
  - poc/quick-ruling/concepts.mjs
  - poc/quick-ruling/concepts.json
  - poc/quick-ruling/tests/concepts.test.mjs
  - poc/quick-ruling/README.md
slice:
ac_digest: AC1=ea2d2ecc AC2=b2cc2898 AC3=ba550a9d AC4=c9dd9325 AC5=625c7ac5
---

## Problem

Players ask what happens when two replacement effects apply to the same event (Doubling Season with Hardened Scales; a creature that would die with two exile effects). The answer is that the affected object's controller, or the affected player, chooses which applies first, then the rest apply in turn (CR 616.1). The grader named "choosing between two replacement effects" among the misses.

Measured 2026-12-11 on the blind card set v2 (`poc/quick-ruling/README.md`, Round 3): with the right cards
confirmed, the engine's evidence answers 48 of 60 questions; 8 of the 12 misses are hard questions, and the grader's
reasons for them name a small set of recurring rules concepts no single card's ruling explains. This ticket adds one
of them as a curated concept guide.

## Functional requirements

- FR1 — `poc/quick-ruling/concepts.json` gains a `replacement-order` entry: a plain-language title, ordered steps a player can
  follow (find the event both effects change; the affected player or the controller of the affected object picks one; apply it; check which effects still apply; repeat), the CR ids it cites (CR 616.1, CR 616.1e, CR 616.1f), and one well-known example card (Doubling Season with Hardened Scales) with a
  one-line explanation.
- FR2 — The entry's routing fires when the question's wording matches ("both", "which one applies", "which first", "order", "instead" together with two cards), and at least two of the cards' Oracle text are replacement effects ("instead", "twice that many", "enters with", "if … would"), and not otherwise.
- FR3 — Rule quotes for the entry are read from `index/rules.jsonl` by id at load time, never written into the entry
  (AGENTS.md: rule text only from the sources; never paraphrased).

## Non-functional requirements

| Dimension | Requirement for this item | How it would red | Convention |
|---|---|---|---|
| Documentation | The concept is listed in the concepts table of `poc/quick-ruling/README.md` with its key, title and cited rules | The README test in `poc/quick-ruling/tests/concepts.test.mjs` greps the table for the concept key; deleting the row reds it | `documentation-conventions.md` |

## Acceptance criteria

- [ ] AC1 — Given `concepts.json`, when the loader validates it, then the `replacement-order` entry exists and every id in its `cites` (CR 616.1, CR 616.1e, CR 616.1f) resolves in `index/rules.jsonl`; red if a cited id is misspelt or the entry is removed — `poc/quick-ruling/tests/concepts.test.mjs` "replacement-order: entry valid"
- [ ] AC2 — Given the question "I have Doubling Season and Hardened Scales, a creature would get one counter, which applies first?" with cards [Doubling Season, Hardened Scales], when `matchConcepts` runs, then `replacement-order` is the first concept returned; red if its routing patterns are deleted or narrowed so this phrasing no longer matches — `poc/quick-ruling/tests/concepts.test.mjs` "replacement-order: routes positive"
- [ ] AC3 — Given the question "Does Hardened Scales work on a creature that enters with no counters?" with cards [Hardened Scales], when `matchConcepts` runs, then `replacement-order` is not returned; red if the routing is widened to fire on a question about one replacement effect alone — `poc/quick-ruling/tests/concepts.test.mjs` "replacement-order: no false route"
- [ ] AC4 — Given the `replacement-order` concept is returned by `answerEvidence`, when its rule quotes are rendered, then each quote equals the text of its id in `index/rules.jsonl` character for character; red if a quote is hand-written into `concepts.json` instead of read by id — `poc/quick-ruling/tests/concepts.test.mjs` "replacement-order: quotes are verbatim"
- [ ] AC5 — Given the example card in the `replacement-order` entry (Doubling Season with Hardened Scales), when the loader validates it, then the name exists in `data/card_names.json`; red if the name is misspelt — `poc/quick-ruling/tests/concepts.test.mjs` "replacement-order: example card exists"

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
