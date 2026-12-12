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
