---
id: "0001"
title: Add the concept-guide engine and the "X is 0 when cast for free" guide
type: feature
next: develop
status: in-progress
qa_level: unit
close_by: develop
qa_manual:
size: m
created: 2026-12-11
source: user
parent:
blocked_by: []
relates: []
expects:
- poc/quick-ruling/concepts.mjs  # new
- poc/quick-ruling/card_engine.mjs
- poc/quick-ruling/concepts.json  # new
- poc/quick-ruling/tests/concepts.test.mjs  # new
- poc/quick-ruling/README.md
claimed_by: "dev-1796971338"
claimed_at: 2026-12-11T06:42:18Z
touches:
  - poc/quick-ruling/concepts.mjs
  - poc/quick-ruling/concepts.json
  - poc/quick-ruling/card_engine.mjs
  - poc/quick-ruling/tests/concepts.test.mjs
  - poc/quick-ruling/README.md
slice:
ac_digest: AC1=4a43fbcb AC2=28805bb4 AC3=923f5b20 AC4=cc530a2e AC6=1d77e414 AC7=977ede96 AC5=2a8738df
---

## Problem

Players ask what X is when a spell with {X} in its cost is cast without paying its mana cost (Omniscience, cascade, "cast it for free" effects). The answer (X is 0) is a rule, CR 107.3b, that no card's own ruling states for every card, so the engine shows the card's text and generic rules and misses it. There is also no engine yet for showing a curated rules concept at all.

Measured 2026-12-11 on the blind card set v2 (`poc/quick-ruling/README.md`, Round 3): with the right cards
confirmed, the engine's evidence answers 48 of 60 questions; 8 of the 12 misses are hard questions, and the grader's
reasons for them name a small set of recurring rules concepts no single card's ruling explains. This ticket adds one
of them as a curated concept guide.

## Functional requirements

- FR0 — A concept-guide engine in the PoC: `poc/quick-ruling/concepts.json` (entries: key, title, steps, cites,
  example, routing patterns over the question and the cards' Oracle text), `poc/quick-ruling/concepts.mjs`
  (`loadConcepts()` validates every entry, `matchConcepts(question, cards)` returns matching concepts best-first), and
  `answerEvidence` in `card_engine.mjs` returning a `concepts` list (at most 2) with each concept's steps and its cited
  rules' verbatim text. Loading fails loudly on an unknown rule id or example card, like `helpers.json` does.

- FR1 — `poc/quick-ruling/concepts.json` gains a `x-is-zero` entry: a plain-language title, ordered steps a player can
  follow (X is chosen while casting; casting without paying the mana cost means X can only be 0; an alternative cost that itself includes X is the exception), the CR ids it cites (CR 107.3b, CR 118.9, CR 601.2b, CR 601.2f), and one well-known example card (Fireball with Omniscience) with a
  one-line explanation.
- FR2 — The entry's routing fires when the question's wording matches ("for free", "without paying", "free cast", "cascade", "alternative cost", "what is X"), and one of the cards' Oracle text or mana cost contains {X}, and not otherwise.
- FR3 — Rule quotes for the entry are read from `index/rules.jsonl` by id at load time, never written into the entry
  (AGENTS.md: rule text only from the sources; never paraphrased).

## Non-functional requirements

| Dimension | Requirement for this item | How it would red | Convention |
|---|---|---|---|
| Documentation | The concept is listed in the concepts table of `poc/quick-ruling/README.md` with its key, title and cited rules | The README test in `poc/quick-ruling/tests/concepts.test.mjs` greps the table for the concept key; deleting the row reds it | `documentation-conventions.md` |

## Acceptance criteria

- [ ] AC1 — Given `concepts.json`, when the loader validates it, then the `x-is-zero` entry exists and every id in its `cites` (CR 107.3b, CR 118.9, CR 601.2b, CR 601.2f) resolves in `index/rules.jsonl`; red if a cited id is misspelt or the entry is removed — `poc/quick-ruling/tests/concepts.test.mjs` "x-is-zero: entry valid"
- [ ] AC2 — Given the question "If I cast Fireball with Omniscience out, what is X?" with cards [Fireball, Omniscience], when `matchConcepts` runs, then `x-is-zero` is the first concept returned; red if its routing patterns are deleted or narrowed so this phrasing no longer matches — `poc/quick-ruling/tests/concepts.test.mjs` "x-is-zero: routes positive"
- [ ] AC3 — Given the question "I cast Fireball for X equals 5 paying all the mana, can they respond?" with cards [Fireball], when `matchConcepts` runs, then `x-is-zero` is not returned; red if the routing is widened to fire on an ordinary paid cast of an X spell — `poc/quick-ruling/tests/concepts.test.mjs` "x-is-zero: no false route"
- [ ] AC4 — Given the `x-is-zero` concept is returned by `answerEvidence`, when its rule quotes are rendered, then each quote equals the text of its id in `index/rules.jsonl` character for character; red if a quote is hand-written into `concepts.json` instead of read by id — `poc/quick-ruling/tests/concepts.test.mjs` "x-is-zero: quotes are verbatim"
- [ ] AC6 — Given a concepts file with an entry citing a rule id that is not in `index/rules.jsonl`, when `loadConcepts` runs on it, then it throws naming the id; red if validation is removed — `poc/quick-ruling/tests/concepts.test.mjs` "engine: rejects unknown rule id"
- [ ] AC7 — Given any card question, when `answerEvidence` runs, then its result has a `concepts` array of at most 2 entries; red if the field is dropped or uncapped — `poc/quick-ruling/tests/concepts.test.mjs` "engine: answerEvidence returns concepts"
- [ ] AC5 — Given the example card in the `x-is-zero` entry (Fireball with Omniscience), when the loader validates it, then the name exists in `data/card_names.json`; red if the name is misspelt — `poc/quick-ruling/tests/concepts.test.mjs` "x-is-zero: example card exists"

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
