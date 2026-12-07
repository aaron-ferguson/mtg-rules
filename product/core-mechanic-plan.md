# Core mechanic: path to a 90% ruling rate without AI

Status: proposal, 2026-12-07. Measurements are in [../poc/quick-ruling/README.md](../poc/quick-ruling/README.md).

## Where we are

| Question type | Share of table questions (guess) | Blind result | Target |
|---|---|---|---|
| Tournament situations (missed trigger, drew extra, slow play…) | most at store events | **86%** reach the right call in ≤ 1 tap; 0.3% wrong direct calls | 90% |
| Card questions (blind, 60) | common | evidence answers it: easy 92%, medium 46%, hard 25% with cards picked; 52% overall when cards are detected from text | 90% "shows the answer" |
| Multi-card interactions | less common, hardest | evidence helps; it doesn't give a ruling | Appeal covers these |

"Success" counts the player picking the right situation from three choices, so the 86% is "one tap from the right
call", not "answered directly".

## Situations: 86% → 90%

1. **Real player text first.** The holdout gap (97.5% dev → 86% blind) is wording, not logic. The free web test
   (`test-before-paying.md`, Stage A) collects descriptions with consent; label 150+ and grow the vocabulary from them.
2. **Weak categories:** stalling, failure to maintain game state, tardiness, outside assistance, loops and cheating
   (4–7 of 10 each). Add player phrasings and tests for each, and teach "slow play vs stalling" with a clarifier
   question ("Do you think they were doing it on purpose?") instead of guessing.
3. **"None of these, tell me more."** When the three choices miss, ask one structured question (what happened: a
   card, a draw, time, a deck, behaviour?) and re-rank inside that group. Most remaining misses had the right
   situation in the top 5 (211/240 within top 5 vs 204 within top 3).
4. **Measure on a fresh blind set (v3)** written by someone who hasn't seen the lexicon, ideally real text. Score once.

Kill criterion stays: below 80% on real text, Judge becomes a situation picker and free text goes to an appeal.

## Card questions without AI

Search alone can't reason about how cards interact. Four things get most table questions there:

1. **Card evidence (built, PoC):** detect card names, show Oracle text and the official Scryfall rulings ranked for the
   question, plus the rules a helper map points to (triggers, replacement, copy, layers, zones, combat keywords).
2. **Interaction recipes (curated, like `curated/infractions.json`):** about 40 recurring patterns, each a short
   decision tree with cited rules: "Does a 'dies' trigger see it if it's exiled instead?", "Does a copy keep counters
   or modifications?", "Can I respond to a cost being paid?", "What happens to auras when the creature leaves?",
   "Who controls a stolen creature's trigger?", "Is X zero off the stack?". The engine routes to a recipe from Oracle
   patterns plus question words; every recipe is validated like `ipg_adjustments.json` and tested with scenarios.
3. **Scenario builder (structured input):** pick the cards, the zone each is in, and what happened in what order
   (cast, activate, trigger, resolve, dies). Structured input makes recipe routing reliable and is the same shape an
   appeal sends to Haiku.
4. **Spike: an open-source rules engine** (Forge or XMage, GPL) to simulate a scenario. Licence (GPL would apply to
   the app if linked) and mobile size are the open questions; a server-side simulation avoids linking. Time-boxed,
   1–2 days.

The long tail of multi-card interactions goes to an **AI judge appeal** (`appeals-and-donations.md`). We should say
plainly that 90% on multi-card interactions without AI is not in reach with the current approach.

## Next measurements

- Situations: v3 blind set (real text where possible), scored once.
- Cards: the 60-case card holdout (Magic Judges quizzes and blog, Foundations release notes), graded independently on
  "does the shown evidence answer it" by difficulty; then again after recipes and the scenario builder.
