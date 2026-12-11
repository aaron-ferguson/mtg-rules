---
id: "0006"
title: Add the "what happens while a spell is cast, and when you can respond" guide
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
claimed_by: "12df"
claimed_at: 2026-12-11T06:47:14Z
touches:
  - poc/quick-ruling/concepts.json
  - poc/quick-ruling/tests/concepts.test.mjs
  - poc/quick-ruling/README.md
slice:
ac_digest: AC1=820567f8 AC2=ed0f8674 AC3=0784ea26 AC4=19e8f238 AC5=f237719e
---

## Problem

Players ask whether they can respond to a cost being paid, a sacrifice made as a cost, or a spell "before it is cast". The answer: casting is a fixed sequence (announce, choose modes and targets, work out the total cost, activate mana abilities, pay) during which no player can respond (CR 601.2); the total cost is locked in before paying (CR 601.2f); only after the spell is cast does anyone get priority (CR 117.3c). The grader named "the order of steps while casting" and a casting-cost ruling that misled the player into thinking the opponent can't respond.

Measured 2026-12-11 on the blind card set v2 (`poc/quick-ruling/README.md`, Round 3): with the right cards
confirmed, the engine's evidence answers 48 of 60 questions; 8 of the 12 misses are hard questions, and the grader's
reasons for them name a small set of recurring rules concepts no single card's ruling explains. This ticket adds one
of them as a curated concept guide.

## Functional requirements

- FR1 — `poc/quick-ruling/concepts.json` gains a `casting-steps` entry: a plain-language title, ordered steps a player can
  follow (announce the spell, choose modes and targets, total the cost, activate mana abilities, pay everything; nobody can respond until it is cast; then players can respond to the spell, not to its costs), the CR ids it cites (CR 601.2, CR 601.2f, CR 601.2h, CR 117.3c, CR 605.3a), and one well-known example card (Village Rites) with a
  one-line explanation.
- FR2 — The entry's routing fires when the question's wording matches ("respond", "in response", "before it's cast", "while paying", "as a cost", "sacrifice" together with casting), or one of the cards' Oracle text has an additional cost ("as an additional cost", "sacrifice"), and not otherwise.
- FR3 — Rule quotes for the entry are read from `index/rules.jsonl` by id at load time, never written into the entry
  (AGENTS.md: rule text only from the sources; never paraphrased).

## Non-functional requirements

| Dimension | Requirement for this item | How it would red | Convention |
|---|---|---|---|
| Documentation | The concept is listed in the concepts table of `poc/quick-ruling/README.md` with its key, title and cited rules | The README test in `poc/quick-ruling/tests/concepts.test.mjs` greps the table for the concept key; deleting the row reds it | `documentation-conventions.md` |

## Acceptance criteria

- [ ] AC1 — Given `concepts.json`, when the loader validates it, then the `casting-steps` entry exists and every id in its `cites` (CR 601.2, CR 601.2f, CR 601.2h, CR 117.3c, CR 605.3a) resolves in `index/rules.jsonl`; red if a cited id is misspelt or the entry is removed — `poc/quick-ruling/tests/concepts.test.mjs` "casting-steps: entry valid"
- [ ] AC2 — Given the question "They cast Village Rites sacrificing their creature, can I respond by exiling the creature before it's sacrificed?" with cards [Village Rites], when `matchConcepts` runs, then `casting-steps` is the first concept returned; red if its routing patterns are deleted or narrowed so this phrasing no longer matches — `poc/quick-ruling/tests/concepts.test.mjs` "casting-steps: routes positive"
- [ ] AC3 — Given the question "How many cards does Village Rites draw?" with cards [Village Rites], when `matchConcepts` runs, then `casting-steps` is not returned; red if the routing is widened to fire on a question about the spell's effect — `poc/quick-ruling/tests/concepts.test.mjs` "casting-steps: no false route"
- [ ] AC4 — Given the `casting-steps` concept is returned by `answerEvidence`, when its rule quotes are rendered, then each quote equals the text of its id in `index/rules.jsonl` character for character; red if a quote is hand-written into `concepts.json` instead of read by id — `poc/quick-ruling/tests/concepts.test.mjs` "casting-steps: quotes are verbatim"
- [ ] AC5 — Given the example card in the `casting-steps` entry (Village Rites), when the loader validates it, then the name exists in `data/card_names.json`; red if the name is misspelt — `poc/quick-ruling/tests/concepts.test.mjs` "casting-steps: example card exists"

## QA plan

- **Why that level:** pure functions over committed data files; no wiring outside the PoC.
- **Specific checks:** `node --test poc/quick-ruling/tests/` (the `unit` command in `.tickets/config.yml`).

## Out of scope

- Measuring the change on a blind set: that is the milestone check after all six concepts land.
- Any app UI. The PoC returns the concept in `answerEvidence`'s result; how the app shows it is a later design item.

## Notes & decisions

- 2026-12-11 develop: FR2 says question words OR an additional-cost card route it, but AC3 (how many cards Village Rites draws) would then route. Built as casting or cost wording in the question or Oracle AND a responding or paying word in the question; AC3 governs.

- 2026-12-11 queue: routed to `develop` — no surface and no open decision; the rules content is fixed by the CR and
  the example is a judgement the builder makes with the cards' Oracle text open. Mint test: no open ticket serves
  this outcome other than the concept-guide engine ticket it is blocked by, which carries the engine, not this content.
