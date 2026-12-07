# Proof of concept: a proposed call without AI

**Throwaway code** (`discovery-conventions.md`: a prototype is built to be thrown away). It answers one question
before we build Quick mode: *can the app turn a player's own words into the right judge situation and a cited,
REL-scoped call, with no LLM?* Run 2026-12-07.

## How it works

```
player text ──▶ match a situation (index/infractions.json, 24 situations)
                 ├─ confident  ──▶ assemble the call for the REL from the index (JAR or IPG text, MTR, scope check)
                 ├─ plausible  ──▶ "Which of these happened?" (top 3 situations)
                 └─ no match   ──▶ rule search results (game-rules question or unknown)
```

- `pipeline.mjs`: four matchers (A `aliases`: the MCP's existing matcher; B `search`: BM25 rule search voting for situations;
  C `hybrid`: A+B; D `lexicon`: aliases plus `lexicon.json`, a player-vocabulary list), routing, and call assembly.
  Every quote is read from `index/` by id; nothing is hand-written.
- `evaluate.mjs`: scores the matchers on the blind set. Thresholds are tuned on a dev split (64 items) and reported on the
  test split (96 items) only.
- `rules_questions.mjs`: can search find the rules an expert cited for card-interaction questions (`validation/cases.jsonl`)?
- `data/player_descriptions.jsonl`: **160 blind descriptions** written by a separate agent that never saw the repo's
  aliases or tests: slang, typos, dictation run-ons, long rambles, 23 deliberately ambiguous items, 25 game-rules
  questions and 15 out-of-scope ones.

Run: `make mcp`, then `node evaluate.mjs` and `node rules_questions.mjs` from this folder.

## Results (test split, 96 items: 72 situations, 24 rules/out-of-scope)

| Matcher | Right situation first | Right one in top 3 | Confident calls: right / wrong |
|---|---|---|---|
| A. Existing aliases | 50% | 67% | never confident enough |
| B. Rule search only | 42% | 51% | 6 / 0 |
| C. Aliases + search | 61% | 74% | never confident enough |
| **D. Aliases + player lexicon** | **68%** | **82%** | depends on the threshold (below) |

Matcher D: confidence threshold against outcome (`results/lexicon-threshold-curve.txt`; the curve is read from the test split, so it is a description, not a tuned result):

| Threshold | Direct calls, right | Direct calls, wrong |
|---|---|---|
| 5.5 (tuned on dev) | 27 | 7 (one was an out-of-scope question) |
| 7 | 16 | 1 |
| 10 | 4 | 0 |

**Call assembly:** 72 calls (24 situations × 3 RELs) built from the index, every citation resolved, **0 scope errors**
(no IPG penalty at Regular REL, IPG base penalty stated at Competitive/Professional).

**Card-interaction questions** (20 expert questions, top 10 CR results): at least one cited rule found in 50%, and only
22% of all cited rules. Adding the cards' Oracle text did not help (45% / 18%).
For comparison, the 27 judge-written scenarios in `tests/scenarios.json` find an expected rule first in 18 and in the top three in 24.

## What this means

1. **Validated: the back half.** Given the right situation and REL, a cited, correctly scoped call can be built from
   the rules text alone, offline.
2. **Partly validated: understanding the player.** Without AI, a curated player-vocabulary list moves the right situation into
   the top three for about 4 in 5 descriptions. Only about 1 in 4 is safe to answer directly. So **Quick mode should
   default to "Which of these happened?" (three choices, each one tap from the call)** and answer directly only above a
   strict threshold. That fits the prototype's "One question first" pattern.
3. **Not validated: card interactions without AI.** Keyword search cannot reason about how two cards interact. Free mode
   should show the relevant rules and card text and say "ask a judge", or offer an appeal, never a headline call.
4. The lexicon is brittle: wrong calls came from single words ("grabbed", "I swear", "can I ask my friend"). A real
   build needs negative cues, a bigger curated vocabulary with tests, and real player text.

## Limits of this test (read before trusting the numbers)

- The descriptions were written by one AI agent imitating players, not by real players. Real wording will differ.
- Small sample: 96 test items, about 3 per situation. One item is about 1 percentage point.
- The lexicon was written in about half an hour from general knowledge and dev-split failures; the test split was not read
  while writing it, but the same author (this session) built both the matchers and the evaluation.
- The clarifying question, follow-ups and voice were not tested.

## Proposed next step and kill criterion

Collect **100+ real descriptions** from store judges and players (the free web test in `product/test-before-paying.md`
can collect them, with consent), label them, and re-run. Proposed kill criterion, for the owner to confirm:
**if fewer than 80% of real descriptions have the right situation in the top three**, Quick mode becomes a situation
picker (browse and search only) and free-text calls go to an appeal.

## Round 2 (2026-12-07): toward 90%

Files: `exam.mjs` (routing: direct call, "Which of these happened?" with three choices, rules search, or "unclear"),
`card_engine.mjs` + `helpers.json` (card names, Oracle text and official rulings from Scryfall, and a helper map from
Oracle/question patterns to CR rules), `card_eval_dev.mjs`. Handoff notes: `HANDOFF.md`.

**Success** means the player reaches the right answer in at most one tap: a correct direct call, the right situation
among three choices, a rules question routed to rules search, or an out-of-scope question not answered. While tuning,
a wrong direct call costs four successes.

| Set | Items | Success | Wrong direct calls |
|---|---|---|---|
| Dev (seen while building) | 160 | 97.5% | 0 |
| **Blind holdout v2** (written by a separate agent, scored once) | 300 | **86.0%** | **0.3%** (1) |

- Holdout by kind: situations 85% (204/240), rules questions 85% (34/40), out of scope 100%.
- Weakest situations: stalling 4/10, failure to maintain game state 6/10; tardiness, outside assistance, loops and
  cheating 7/10 each. The dev/holdout gap (97.5 to 86) is overfitting to one author's wording.
- **The 90% target is not met.** v2 is now used up; the next measurement needs a new blind set (v3), ideally real
  player text from the web test.

**Card interactions** (20 expert questions from `validation/cases.jsonl`):

| | Plain search | Card engine |
|---|---|---|
| At least one cited rule found | 50% (top 10) | 75% (top 5) |
| Share of cited rules in the top 10 | 22% | 42% |
| Card names found in the question | | 37 / 51 |

**Card holdout** (60 new blind cases from Magic Judges quizzes and blog and the Foundations release notes; graded
by an independent agent on "would a player reach the official answer from the question plus the evidence shown"):

| Cards | Easy (24) | Medium (24) | Hard (12) | All (60): yes / partly / no |
|---|---|---|---|---|
| Detected from the typed question | 20 yes | 9 yes | 2 yes | **52%** / 18% / 30% |
| Picked by the player (scenario builder) | 22 yes | 11 yes | 3 yes | **60%** / 22% / 18% |

Answers come mostly from official card rulings; the top-5 CR list is often generic. Reasons for "no": card not
detected (11), a stack/casting rule missing (6), a nearby ruling that misleads (6), a basic game-concept rule
missing (4). A first grading pass found blank card text, caused by Scryfall rate-limiting parallel lookups; fixed.

Better evidence, but evidence isn't a ruling: the top official Scryfall rulings directly answer only 1 or 2 of the
first 10 hard questions. Multi-card interactions don't reach a ruling without AI; that is what the AI judge appeal is
for (`product/appeals-and-donations.md`).
