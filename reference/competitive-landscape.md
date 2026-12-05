# Competitive landscape: tools that overlap with the judge assistant

Researched 2026-12-05 from web search results only. **Most product pages could not be opened**
(the session network blocked them), so entries below repeat what search snippets said. Nothing here
is verified by using the product. Treat every claim as a lead, and re-check before relying on it.

## What we are building (for comparison)

A rules repository that is word-for-word from the official PDFs, with an MCP server and a judge-ruling
prompt. A judge describes a situation and gets a ruling with dated citations to CR, MTR, IPG and JAR,
scoped to the event REL (Regular REL uses JAR; IPG penalties apply only at Competitive and Professional).
Rulings are checked against outside judge sources (`validation/`).

## Findings

| Tool | Kind | What it does (as reported) | Overlap | Source |
|---|---|---|---|---|
| MTG Judge | AI rules assistant (web) | Says answers are grounded in the Comprehensive Rules plus Scryfall card search | High for CR and cards; REL and penalties not stated | [landing page](https://mtg-judge-landing.pages.dev/) |
| Arbiter | AI rules judge, Discord, beta | "AI-powered rules judge" for Magic | Medium; sources and REL handling unknown | [site](https://s3website.pages.dev/arbiter) |
| MagicJudge | iPhone app | "AI-powered assistant" for Magic rules | Medium; details unknown | [App Store](https://apps.apple.com/mx/app/magicjudge/id6738770397) |
| JudgeBot | Discord bot | Pulls up policy and rules documents; modelled on the Scryfall bot | Lookup only, not rulings | search result summary only |
| JudgeOrbit (2026) | Judge companion app | Infraction and penalty reference, penalty and fix guide | High for IPG/JAR; a judges forum post (Aug 2026) reports several inaccuracies in its penalty and fix guide | [forum post](https://apps.magicjudges.org/forum/post/304227/) |
| MTG Guide (Michael Wybrow) | iOS app, paid | Offline, searchable cards, rulings, CR, MTR, IPG | Reference lookup, no situation-to-ruling reasoning | [App Store](https://apps.apple.com/us/app/mtg-guide/id378754271) |
| Android judge app (unnamed) | App | Bundles CR, IPG, JAR, MTR with a quick reference for infraction scenarios | Medium | [forum post](https://apps.magicjudges.org/forum/post/304024/) |
| mtg-oracle (gregario) | MCP server, MIT, Node | 14 tools: card search, rulings, legality, `lookup_rule`, `get_glossary`, `get_keyword`, Commander tools. Rules come from Academy Ruins, not the PDFs. README read in full. | Same MCP approach; CR only, no MTR/IPG/JAR, no REL | [README](https://raw.githubusercontent.com/gregario/mtg-oracle/main/README.md) |
| mtg-mcp (PyPI) | MCP server | CR lookup by section or keyword, rules search | CR only | [PyPI](https://pypi.org/project/mtg-mcp) |
| mtg-mcp-server (j4th) | MCP server | Rules support optional, off by default; CR section index | CR only | [Smithery](https://smithery.ai/server/j4th/mtg-mcp-server) |
| ericraio/mtg-mcp | MCP server (Swift) | `search_rules`, `explain_concept` over CR sections | CR only | [listing](https://mcpservers.org/servers/ericraio/mtg-mcp) |
| UrzaGPT | Research paper | LoRA-tuned LLMs for Magic (arXiv 2508.08382) | Research on model tuning, not a product; details not read | [arXiv](https://arxiv.org/html/2508.08382v1) |
| Wizards of the Coast patent | Patent filing | Gameplay assistant that answers rules questions, scores its confidence, then rules or asks for more information (per Draftsim). No released product found. | Same end goal; an official entrant is a risk to watch | [Draftsim](https://draftsim.com/mtg-ai-assistant-wotc/) |

## Takeaways (provisional)

- **CR-only MCP lookup is already crowded.** Four open-source servers exist, so a CR lookup alone is not a differentiator.
- **Gaps none of them were reported to cover** (unverified, since most pages were unread): MTR, IPG and JAR
  as first-class sources; REL-aware consequences; IPG upgrade/downgrade tracking; dated citations that survive
  rule renumbering; and checking rulings against outside judge sources.
- **Accuracy is the weak point of the apps.** JudgeOrbit reported errors suggest judges will distrust a penalty
  guide that is not word-for-word from the IPG.
- **AI chat tools (MTG Judge, Arbiter, MagicJudge) are the closest competitors** on user experience. None of their
  accuracy claims were verified.

## Open items

1. Open the unread pages (needs `mtg-judge-landing.pages.dev`, `s3website.pages.dev`, `arxiv.org`,
   `apps.magicjudges.org`, `apps.apple.com` and `draftsim.com` allowed in the environment) and fill in price,
   sources, REL handling and evaluation results.
2. Try the closest competitors on the cases in `validation/cases.jsonl` and record where they disagree with us.
3. Check whether the Wizards patent has become a product.
4. Per `discovery-conventions.md`, decide what evidence says a judge would use ours over these before building.
