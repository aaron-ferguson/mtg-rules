# Engine test page (artifact "Judge! engine test")

The no-AI engine bundled for the browser, plus an optional AI judge, so the owner can compare:
- **Option 1, evidence only:** confirmed cards, official rulings, concept guides and the top 5 rules. No verdict on card interactions.
- **Option 2, AI judge:** the same evidence sent to Claude through the artifact `sample` capability (quick tier), with
  `search_rules` and `get_rule` tools over the local rules index. It must cite what it was shown or looked up, or
  answer "not sure"; an answer citing nothing it saw is shown as not sure.
- Tournament situations use the lexicon router and thresholds from `exam.mjs` and `assembleCall` from `pipeline.mjs`.
- Each answer has Right / Wrong / Can't tell buttons; the test log copies as JSON.

Artifact pages cannot call Scryfall, so card data ships with the page as 64 shard files (`cards/N.json`, a hash of the
lower-case name), loaded only when a question needs that card. A real app would call the API instead.

Build (in a scratch folder; outputs are not committed, 38 MB):
1. `node fetch_full.mjs` (Scryfall search pages, `unique=cards`, full Oracle with power/toughness), then `node shard.mjs`
   (adds official rulings from `data/scryfall/rulings.jsonl`).
2. Bundle `src/entry.mjs` with esbuild: `--bundle --format=esm --platform=browser`, alias `node:fs`, `node:path`,
   `node:url` to the shims in `src/`, define `import.meta.url` as `"file:///repo/poc/quick-ruling/x.mjs"` and
   `process.env.MTG_RULES_DIR` as `undefined`, output `engine.js`.
3. Copy `index.html`, `engine.js`, the data files listed in `index.html` (`FILES`) into `data/`, and `cards/`; publish.

`test_bundle.mjs` runs the bundle in node the way the page does.
