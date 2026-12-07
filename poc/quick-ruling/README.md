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
   should show the relevant rules and card text and say "ask a judge", or offer Pro, never a headline call.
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
picker (browse and search only) and free-text calls are Pro-only.
