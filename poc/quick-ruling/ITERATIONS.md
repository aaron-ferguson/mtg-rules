# Miss loop on real questions

Goal (owner, 2026-12-12): above 90% on cards found and on full rulings, for rules interactions and event penalties.
Method: a small dev batch of real Cranial Insertion questions (2024 and earlier; readable), find the misses, improve
the tools, re-check the batch plus the older sets for regressions, then a fresh small batch. The 2025 set
`real_ci_v1` (60) stays untouched as the measure. Original question wording lives only in gitignored
`data/holdout/*_local.jsonl`.

Scores: card finding = `confirm_eval.mjs` "exactly right" (right cards, no extras); evidence = blind grader YES rate.

## Round 1: dev batch `real_ci_dev1` (20 questions, 4 articles from 2024)

**Card finding.** Before: exactly right 70%, all 39 cards found, 7 wrong cards shown. Three causes:

| Cause | Example | Fix |
|---|---|---|
| A "the ..." phrase of everyday words read as a card | "at the end of the turn" → The End | lower-case "the ..." names made of the 1,500 most frequent English words are skipped unless capitalised |
| A rules word treated as a short card name | "untap" → Untap, Upkeep, Draw | only short names that are creature types (Kaito, Sorin) are taken out of the common-word list |
| A shorter second mention of a card already found | "Inferno" after Calamity, Galloping Inferno; "the Brute" | a card whose name words are all inside another found card's name is dropped; the fuzzy step skips such words |

A wider first version (any all-common lower-case name) lost Double Down, Cut Short and Spellscorn Coven on the
AI-written v3 set, so it was narrowed to "the ..." names. After: dev batch 95% exactly right (1 extra: "bring
back", an adventure name), no change or better on v1, v2 and v3. Guards: `tests/confirm.test.mjs`.

**Evidence.** Before: grader YES 9/20 (45%), PARTIAL 5, NO 6. In 10 of the 11 misses the deciding rule existed but
was not in the 5 rules shown; the ranker favoured generic trigger rules (CR 603.2, 603.3). Fix: weighted helper
patterns for specific interactions (`helpers.json`, weight 6), a two-replacement-card rule (CR 614.5, 616.1), and
the replacement-order guide routing on two replacement cards alone. Deciding rule in the top 5 on those misses:
3/10 → 7/10. After: grader YES **15/20 (75%)**, PARTIAL 2, NO 3. Still missing: CR 109.2 (a creature with no zone
named is on the battlefield), CR 506.3b, CR 603.10a with separate delayed triggers, a Soulflayer-style
last-known-information fact. The concept guides again changed no grade.

These fixes were made on the batch they are scored on, so the 75% is optimistic. Next: a fresh batch (2023
articles) to see how much of the gain carries over.

## Round 2: fresh dev batch `real_ci_dev2` (20 questions, 4 articles from 2023)

**Scored before any change** (engine before round 1 vs after, blind X/Y): card finding exactly right 90% → 100%.
Evidence: YES 9/20 for both versions, PARTIAL 9, NO 2. Round 1's rule hints changed only 2 of 20 packs and no
grade: they did not carry over. Each real question needs a different deciding rule.

Misses (deciding rule): dies triggers look back with simultaneous combat damage (CR 510.2, 603.10a), ordering own
triggers and the intervening "if" (603.3b, 603.4), a trigger with no legal target is removed (603.3d), layers and
timestamps (613.1d, 613.1f, 613.4b/c, 613.7), casting copies (707.12), do as much as possible (609.3), doubling
counters (701.10e), and printed power/toughness off the battlefield (208.3). The packs also never showed a card's
power/toughness, which decided one case (a bug).

Fixes, kept general (categories, not cards): Oracle text now includes printed power/toughness, loyalty and defense;
a layer recipe when two or more cards set or modify power/toughness, add or remove abilities, or change types;
question hints for simultaneous deaths, multiple blockers, no legal target, empty zones, trigger order, power off
the battlefield; Oracle hints for doubling counters, casting copies, the intervening "if". Deciding rule in the top
5 on dev2's misses: 9/11, and dev1 still 7/10. This is on the batch it was tuned on; dev3 is the test.

## Owner direction (2026-12-12)

Card finding: optimise recall (cards found, target 90%); extra candidates are fine because the player removes them
with one tap. Rulings: optimise precision; never project false confidence. An honest "not sure" beats a confident
wrong answer.

## Round 3: fresh dev batch `real_ci_dev3` (20 questions, 4 articles from 2022)

**Evidence, scored before any change** (engine before round 1 vs after round 2, blind X/Y): YES 10/20 for both.
Round 2 won one case (timestamps for two control effects) and lost one (the layer recipe pushed out the dash rule
and its timestamp rule pointed the player the wrong way). Net zero again. The misses were again each a different
general rule (CR 603.3a trigger controller, 608.2b partly legal targets, 305.1 land is not a spell, 603.3b, 108.4a,
613.6, 603.8, 701.28c).

| Fresh batch | Evidence YES, engine before round 1 | after the latest round |
|---|---|---|
| dev2 (2023) | 9/20 | 9/20 |
| dev3 (2022) | 10/20 | 10/20 |

Hand-written rule hints have not carried over to new questions in two rounds: **diminishing returns**, raised
with the owner.

**Answer confidence** (`confidence.mjs`, `confidence_eval.mjs`): shallow signals (ruling word overlap, a ruling
naming another card, curated patterns) gave precision 76% on dev1 and 44% on dev2 for "high"; they do not tell an
answered question from an unanswered one.

**Card finding, recall first.** Fixes: comma names typed in full ("Vorinclex, Monstrous Raider" was read as the
card Vorinclex); a lone lower-case word that is a card name or a word of card names, not game vocabulary and not
among the 2,000 most frequent English words, becomes a candidate or a choice; choices are ordered most-played
first (`data/card_rank.json`, EDHREC rank). Cards found:

| Set | Before | After |
|---|---|---|
| v1 (AI, 60) | 97% | 99% |
| v2 (AI casual, 60) | 85% | 92% |
| v3 (AI casual, 60) | 81% | 92% |
| real dev1, dev2, dev3 | 100%, 100%, 95% | 100%, 100%, 100% |

Extra candidates rose (v3: 5 → 14 across 60 questions), which the owner accepted.
