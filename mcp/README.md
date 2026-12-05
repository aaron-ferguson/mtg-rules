# mtg-rules MCP server

Stdio MCP server over this repository's `index/`, plus live card data from Scryfall.

## Install

```bash
cd mcp && npm ci && npm run build
```

Claude Code:
```bash
claude mcp add mtg-rules -- node /absolute/path/to/mtg-rules/mcp/dist/index.js
```
Claude Desktop / other clients (`mcpServers` config):
```json
{ "mtg-rules": { "command": "node", "args": ["/absolute/path/to/mtg-rules/mcp/dist/index.js"] } }
```
The server finds the repo automatically; set `MTG_RULES_DIR` to point it at a different checkout.

## Tools

| Tool | Purpose |
|---|---|
| `get_rule(id, include_children?, as_of?)` | Verbatim text + citation: `702.19c`, `CR 613`, `CR section 5`, `MTR 3.4`, `MTR B`, `IPG 2.1`, `JAR Common Issues: missed-trigger`. `as_of` (YYYY-MM-DD) translates a citation from an older rules version to today's number; without it, renumbered ids carry a note |
| `search_rules(query, doc?, rel?, limit?)` | BM25 + alias search across all documents; `rel` ranks JAR (regular) or IPG (competitive) first |
| `define(term)` | CR glossary entry |
| `get_keyword(name)` | All rules for a keyword ability/action |
| `related(id)` | Cites / cited-by / parent / CR↔policy bridges / judge situations |
| `toc(doc?, section?)` | Browse structure with summaries |
| `get_infraction(situation, rel?)` | Judge call → REL-appropriate remedy text, a **Consequence at … REL** section quoted from the JAR (Regular) or the IPG penalty (Competitive/Professional), and related MTR/CR rules (default Regular REL) |
| `check_ruling_scope(ruling, rel)` | Checks a drafted ruling's consequences fit the REL: no IPG penalties at Regular; Game Loss only for repeated behaviour and Disqualification only for Serious Problems (JAR); the IPG base penalty stated at Competitive/Professional, and any other penalty must be an IPG upgrade/downgrade whose condition the ruling states |
| `get_card(name, set?, include_rulings?)` | Oracle text, legality and official rulings via Scryfall (network) |

Prompt: `judge_ruling(situation, rel?)` is a procedure for a cited ruling: establish REL → card text → game rules →
infraction/remedy → verbatim citations → caveats.

## Tests

`npm test` runs unit tests, a mocked Scryfall test, the judge-scenario search regression from `../tests/scenarios.json`,
and REL scoping tests: every curated situation at every REL, the judge calls in `../tests/rel_scenarios.json`, the scope
checker, and a check that the JAR sentences quoted for escalation still exist verbatim.
