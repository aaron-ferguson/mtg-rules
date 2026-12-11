---
id: "0004"
title: Add the "cast triggers happen even if the spell is countered" guide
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
claimed_by: "ed26"
claimed_at: 2026-12-11T06:46:02Z
touches:
  - poc/quick-ruling/concepts.mjs
  - poc/quick-ruling/concepts.json
  - poc/quick-ruling/tests/concepts.test.mjs
  - poc/quick-ruling/README.md
slice:
ac_digest: AC1=bd5f9890 AC2=2a330af5 AC3=10bd3b81 AC4=c59ba096 AC5=2d539372
---

## Problem

Players ask whether a "whenever you cast" or "when you cast this" ability still happens if the spell is countered or its targets become illegal, and when its condition is checked. The answer: the ability triggers when the spell becomes cast, at the end of casting (CR 601.2i), and it resolves before the spell, independently of it; an "if" condition is checked when the trigger event happens (CR 603.4). The grader named "a trigger condition checked only when the spell is cast" among the misses.

Measured 2026-12-11 on the blind card set v2 (`poc/quick-ruling/README.md`, Round 3): with the right cards
confirmed, the engine's evidence answers 48 of 60 questions; 8 of the 12 misses are hard questions, and the grader's
reasons for them name a small set of recurring rules concepts no single card's ruling explains. This ticket adds one
of them as a curated concept guide.

## Functional requirements

- FR1 — `poc/quick-ruling/concepts.json` gains a `cast-triggers` entry: a plain-language title, ordered steps a player can
  follow (the trigger happens as the spell becomes cast; it goes on the stack above the spell and resolves first; countering the spell does not undo it), the CR ids it cites (CR 601.2i, CR 603.2, CR 603.4), and one well-known example card (Young Pyromancer) with a
  one-line explanation.
- FR2 — The entry's routing fires when the question's wording matches ("countered", "still trigger", "still get", "in response", "when you cast", "whenever you cast"), and one of the cards' Oracle text contains "cast" in a trigger ("whenever you cast", "when you cast"), and not otherwise.
- FR3 — Rule quotes for the entry are read from `index/rules.jsonl` by id at load time, never written into the entry
  (AGENTS.md: rule text only from the sources; never paraphrased).

## Non-functional requirements

| Dimension | Requirement for this item | How it would red | Convention |
|---|---|---|---|
| Documentation | The concept is listed in the concepts table of `poc/quick-ruling/README.md` with its key, title and cited rules | The README test in `poc/quick-ruling/tests/concepts.test.mjs` greps the table for the concept key; deleting the row reds it | `documentation-conventions.md` |

## Acceptance criteria

- [ ] AC1 — Given `concepts.json`, when the loader validates it, then the `cast-triggers` entry exists and every id in its `cites` (CR 601.2i, CR 603.2, CR 603.4) resolves in `index/rules.jsonl`; red if a cited id is misspelt or the entry is removed — `poc/quick-ruling/tests/concepts.test.mjs` "cast-triggers: entry valid"
- [ ] AC2 — Given the question "If they counter my Lightning Bolt, do I still get the Young Pyromancer token?" with cards [Young Pyromancer, Lightning Bolt], when `matchConcepts` runs, then `cast-triggers` is the first concept returned; red if its routing patterns are deleted or narrowed so this phrasing no longer matches — `poc/quick-ruling/tests/concepts.test.mjs` "cast-triggers: routes positive"
- [ ] AC3 — Given the question "Does Young Pyromancer's token have haste?" with cards [Young Pyromancer], when `matchConcepts` runs, then `cast-triggers` is not returned; red if the routing is widened to fire on a question about the token, not the cast trigger — `poc/quick-ruling/tests/concepts.test.mjs` "cast-triggers: no false route"
- [ ] AC4 — Given the `cast-triggers` concept is returned by `answerEvidence`, when its rule quotes are rendered, then each quote equals the text of its id in `index/rules.jsonl` character for character; red if a quote is hand-written into `concepts.json` instead of read by id — `poc/quick-ruling/tests/concepts.test.mjs` "cast-triggers: quotes are verbatim"
- [ ] AC5 — Given the example card in the `cast-triggers` entry (Young Pyromancer), when the loader validates it, then the name exists in `data/card_names.json`; red if the name is misspelt — `poc/quick-ruling/tests/concepts.test.mjs` "cast-triggers: example card exists"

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
