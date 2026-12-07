# Handoff (2026-12-07, mid-task, paused for context compaction)

## Owner's latest request (being worked on)
1. Drop the paid tier; put a **donation** option where Pro was. Research donate-button best practices and what actually produces donations.
2. Finish more thorough testing of the core mechanic; **target: 90% success giving a ruling**.
3. "Appeal the ruling" replaces the AI mode: driven by **Claude Haiku 5.5 only**, very tight controls, a limited number of appeals and input/output tokens per player. Not labelled as AI (validate whether that's allowed). Help set the right limits for a donation-funded free app.
4. Make **card-interaction questions work without AI** (Oracle text, Scryfall rulings, zones, casting/activation sequence helpers).
5. Validate the owner's assumption: in-app purchases for extra appeals are OK under the Fan Content Policy / Scryfall terms because they pay for our engine's appeal, not for Scryfall data.

## Done so far (this round)
- **Situation engine** (`pipeline.mjs` lexicon variant + `lexicon.json`, negation handling) and **exam** (`exam.mjs`):
  thresholds tuned on the 160 dev items; holdout `data/holdout/situations_v2.jsonl` (300 items, written blind by an agent, never read by the developer) scored ONCE:
  - **Overall 86.0% (258/300)**, wrong direct calls **0.3% (1/300)**. Situations 85.0% (204/240), RULES routing 85% (34/40), OUT 100%.
  - Dev was 97.5% (overfit, expected). Right situation within top 5: 211/240 (88%).
  - Weakest categories (aggregate only): stalling 4/10, failure-to-maintain-game-state 6/10, tardiness, outside-assistance, loops, cheating 7/10.
  - **The holdout is now consumed**: any further tuning needs a NEW blind set (v3) for the next measurement. Do not read situations_v2 items.
- **Card engine** (`card_engine.mjs`, `helpers.json`, `card_eval_dev.mjs`): card-name detection (Scryfall catalog), Oracle + official rulings via api.scryfall.com (cached in `data/card_cache.json`), helper map from Oracle/question patterns to CR rules.
  On the 20 dev cases (`validation/cases.jsonl`): ≥1 expert-cited rule in top 5 = 75% (was 50% with plain search); share of cited rules in top 10 = 42% (was 22%). Card names detected from free text 37/51.
  Manual look at top-3 official rulings: they directly answer only ~1–2 of 10 hard Cranial Insertion questions. Conclusion so far: evidence retrieval alone does not *give a ruling* for multi-card interactions.
- **Haiku 5.5 pricing** (claude-api skill, cached 2026-11-03): `claude-haiku-5-5`, $0.10 input / $0.50 output per MTok (prompts ≤100K), cache reads ~0.1x, writes 1.25x (5-min TTL), min cacheable prefix 512 tokens; adaptive thinking on by default (effort default medium; use low); no server-side refusal fallback; tokenizer ~30% more tokens than Haiku 4.5.
  Rough cost per appeal (single structured call, engine pre-retrieves evidence: ~8K input with ~3K cached, ≤1.5K output) ≈ $0.0013.
- bulk download host `data.scryfall.io` is blocked by the network proxy; api.scryfall.com works.

## Still running / pending
- Agent: donations + appeal IAP + AI-disclosure research → will write `reference/donations-and-appeals-research.md`.
- Agent: 60 new card-interaction cases (holdout) → `data/holdout/card_cases.jsonl` (do not read the items; score with aggregates and, for "does the evidence answer it", an independent grader agent).

## Next steps
1. When the card cases land: run `card_eval_dev.mjs data/holdout/card_cases.jsonl`-style scoring (aggregates only) and an independent grader pass ("does shown evidence contain the answer?"), by difficulty.
2. Write `product/appeals-and-donations.md`: appeal design (single Haiku call, evidence-only grounding, cite-only-given-ids validation, scope check, off-topic refusal, caps), limits table and budget math, donation design from the research, verdict on IAP-for-appeals and on the "not labelled AI" plan (minimal disclosure).
3. Card questions without AI: propose (a) curated interaction recipes for common table questions, (b) a scenario-builder UI with structured input, (c) investigate an open-source rules engine (Forge/XMage, GPL) as a spike; Appeal covers the long tail. Be explicit that 90% on multi-card questions without AI is not reached.
4. Path to 90% for situations: real player text (Stage A web test), weak-category vocabulary, a "None of these, tell me more" second pass; measure on a fresh blind v3 set.
5. Update `product/build-plan.md`, `product/design-principles.md` (Pro → Donate + Appeal), README results; commit and push; report to the owner.
