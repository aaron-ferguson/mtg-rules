# Enrichment spec (for agents writing curated/parts/*.json)

Rule text in this repo is generated from the official PDFs and must never be edited.
Enrichment adds **navigation metadata only**: short summaries, tags and player-language
aliases. `scripts/build.py` merges `curated/summaries.json`, `curated/tags.json` and
`curated/aliases.json` into front-matter, README tables and `index/`.

## Input
A batch manifest: a JSON list of `{id, path, tokens, note?}`. Read every listed file.
Entries with a `note` are folder or section indexes. Summarize the whole rule or section,
reading its README and skimming its children as needed.

## Output
Write exactly one file, `curated/parts/<batch-name>.json`:

```json
{
  "summaries": { "CR 702.19": "Trample lets excess combat damage from an attacker go to the player or planeswalker it attacks." },
  "tags":      { "CR 702.19": ["combat", "damage-assignment", "keyword-ability"] },
  "aliases":   { "trample": ["CR 702.19"], "trample over planeswalkers": ["CR 702.19c"] }
}
```

### summaries (required: one per manifest id)
- At most 20 words, plain English, describing **what the file covers**, so a reader can decide whether to open it.
- Do not quote the rule, invent rulings, or add strategy advice. If unsure, describe the topic, not the outcome.
- Do not start with "This rule", "This section" or the id.

### tags (required: 2–6 per id)
- Lowercase, hyphenated concept tags. Prefer these shared tags where they fit:
  `combat, damage, priority, stack, timing, casting, costs, mana, triggered-abilities, activated-abilities,
  static-abilities, replacement-effects, prevention, continuous-effects, layers, copy, zones, library, hand,
  graveyard, exile, battlefield, command-zone, tokens, counters, state-based-actions, targeting, control,
  ownership, card-types, creatures, planeswalkers, battles, lands, artifacts, enchantments, auras, equipment,
  double-faced, split-cards, keyword-ability, keyword-action, multiplayer, commander, casual-variant,
  game-start, mulligan, game-end, turn-structure, phases-steps, deck-construction, sideboard, formats,
  banned-restricted, tournament-procedure, communication, shortcuts, hidden-information, shuffling,
  penalties, infraction, game-play-error, tournament-error, unsporting-conduct, cheating, slow-play,
  deck-problems, missed-trigger, backup, judge-procedure, rel-regular, rel-competitive`
- You may add specific tags (e.g. `lifelink`, `layer-7`, `drafting`).

### aliases (encouraged: player-language lookup phrases)
- Map a lowercase phrase a player or judge would actually say to the most specific ids **in your batch**.
- Examples: `"summoning sickness" → CR 302.6`, `"fizzle" → CR 608.2b`, `"draw extra card" → IPG 2.2-style ids`.
- Include each keyword's own name, common misspellings or slang, and the situation phrasing a judge hears ("forgot trigger", "drew too many", "deck has 59 cards").
- Only use ids that appear in your manifest. Use only ids you are confident in; fewer, correct aliases beat many guesses.

## Checks before finishing
- `python3 -c "import json; json.load(open('curated/parts/<batch>.json'))"` must succeed.
- Every manifest id has a summary and tags.
- Do not create or modify any other file.
