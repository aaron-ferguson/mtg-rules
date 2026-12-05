# Competitive landscape: tools that overlap with the judge assistant

Researched 2026-12-05. Product pages were read directly where marked "read"; other entries come from search
snippets only ("snippet") and are leads to re-check. Nobody has *used* any of these products yet, so accuracy
claims are the makers' own.

## What we are building (for comparison)

A rules repository that is word-for-word from the official PDFs, with an MCP server and a judge-ruling
prompt. A judge describes a situation and gets a ruling with dated citations to CR, MTR, IPG and JAR,
scoped to the event REL (Regular REL uses JAR; IPG penalties apply only at Competitive and Professional).
Rulings are checked against outside judge sources (`validation/`).

## Findings

| Tool | Kind | What it does | Overlap with us | Status / source |
|---|---|---|---|---|
| MTG Judge | AI rules assistant (web), free, voluntary tips; by Joemocode | Answers grounded in the CR and Scryfall card search, "with citations you can verify". Says it "is not always correct" and offers an in-app dispute button. No signup. Unofficial fan content. | High for CR and card interactions. Does not mention MTR, IPG, JAR, REL or penalties. | read: [landing page](https://mtg-judge-landing.pages.dev/) |
| MagicJudge | iPhone app, free with in-app purchases; Ambicon ApS | "AI-powered assistant ... trained on the official MTG ruleset"; rule search, card tagging. Latest release notes say every answer is checked against the actual card text. 1 rating. | Medium. Official documents beyond "the ruleset" are not named. | read: [App Store](https://apps.apple.com/mx/app/magicjudge/id6738770397) |
| JudgeOrbit | Android app for judges (iOS not yet available); by Daniel Chew | Offline CR, IPG, JAR, MTR; tournament and penalty tracking, quick reference, flashcards, ban-list checker. Posted to the judges forum 2026-05-08. | High for IPG/JAR reference. A Level 2 judge reported on 2026-08-05 wrong procedures for IPG 2.1-2.3 and wrong penalties for 4.1-4.2 in its penalty and fix guide. | read: [forum post](https://apps.magicjudges.org/forum/post/304227/) |
| MTG Guide (Michael Wybrow) | iOS/iPad app, free with in-app purchases, 4.6 from 730 ratings | Offline cards, Gatherer rulings, and full CR, MTR, IPG text; searchable with linked cross-references. Database updates need Premium. | Reference lookup only, no situation-to-ruling reasoning. | read: [App Store](https://apps.apple.com/us/app/mtg-guide/id378754271) |
| Wizards of the Coast patent | Patent application US-20260045140-A1, published 2026-02-12 (filing date disputed: Draftsim says 2025-10-07, a search snippet of Google Patents says 2025-08-07 with priority to provisional 63/680,599 of 2024-08-07). **Claims not yet read**: Google Patents refused automated access. | Chatbot answers rules questions, scores its confidence, then either rules or asks for more detail; example shown on a phone. Draftsim speculates it could join the Companion app. No product announced as of 2026-04-28. | Same end goal. An official entrant is the main long-term risk. | read: [Draftsim](https://draftsim.com/mtg-ai-assistant-wotc/) |
| mtg-oracle (gregario) | MCP server, MIT, Node 18+ | 14 tools: card search, rulings, legality, `lookup_rule`, `get_glossary`, `get_keyword`, Commander tools. Rules come from Academy Ruins, not the PDFs. | Same MCP approach; CR only, no MTR/IPG/JAR, no REL. | read: [README](https://raw.githubusercontent.com/gregario/mtg-oracle/main/README.md) |
| mtg-mcp (PyPI) | MCP server | CR lookup by section or keyword, rules search. | CR only. | snippet: [PyPI](https://pypi.org/project/mtg-mcp) |
| mtg-mcp-server (j4th) | MCP server | Rules support optional, off by default; CR section index. | CR only. | snippet: [Smithery](https://smithery.ai/server/j4th/mtg-mcp-server) |
| ericraio/mtg-mcp | MCP server (Swift) | `search_rules`, `explain_concept` over CR sections. | CR only. | snippet: [listing](https://mcpservers.org/servers/ericraio/mtg-mcp) |
| Arbiter | Reported as an AI rules judge on Discord, beta | **Not confirmed.** The search result URL (`s3website.pages.dev/arbiter`) is a 404 page for an unrelated site. | Unknown. | unverified lead |
| JudgeBot | Discord bot | Reported to pull up policy and rules documents, modelled on the Scryfall bot. | Lookup only, if accurate. | snippet only |

Ruled out: **UrzaGPT** ([arXiv 2508.08382](https://arxiv.org/abs/2508.08382)) is a fine-tuned LLM for draft pick
recommendations, not rules. The second judges-forum link from the first search turned out to be the same JudgeOrbit post.

## Wizards patent application (US20260045140A1): what is known

- **Status:** pending application, not a granted patent. Title: "Virtual artificial intelligence-based gameplay
  assistant". Applicant: Wizards of the Coast LLC. Published 2026-02-12.
- **Dates conflict:** Draftsim says filed 2025-10-07; a Google Patents search snippet says filed 2025-08-07 with
  priority to provisional 63/680,599 (2024-08-07). Check the USPTO record.
- **Described behaviour (secondary sources only):** a player sends a rules query to a chatbot; the assistant
  computes an answer and a confidence score, then delivers a ruling or asks for more detail; it also maintains a
  digital representation of the current game state, and has a response for scenarios it cannot resolve definitively.
  The patent figure shows a phone, with an example about Tom Bombadil and Elspeth Conquers Death.
- **Not known:** the claim language. Only the claims define what a patent covers, so overlap cannot be judged yet.
  Google Patents refused automated access on 2026-12-05 (a "sending automated queries" block), and no workaround
  was attempted.
- **To finish:** read the claims in USPTO Patent Public Search and compare them with this project (a REL-aware,
  citation-based judge assistant that does not track game state). The pending claims may also change before any
  grant. This is not legal advice; a freedom-to-operate opinion from a patent attorney is the real answer and is
  worth getting before any public launch.

## Takeaways (provisional)

- **CR-only MCP lookup is already crowded.** Four open-source servers exist, so a CR lookup alone is not a differentiator.
- **Gaps none of them were reported to cover** (from the pages read; MagicJudge details are thin): MTR, IPG and JAR
  as first-class sources; REL-aware consequences; IPG upgrade/downgrade tracking; dated citations that survive
  rule renumbering; and checking rulings against outside judge sources.
- **Accuracy is the weak point of the apps.** JudgeOrbit has reported IPG errors on a judges forum, which suggests
  judges will distrust a penalty guide that is not word-for-word from the IPG.
- **MTG Judge and MagicJudge are the closest competitors** on user experience. Neither names MTR, IPG, JAR or REL;
  their accuracy claims are their own and untested.

## Open items

1. Try MTG Judge and MagicJudge on the cases in `validation/cases.jsonl` and record where they disagree with us.
2. Find the real Arbiter, if it exists, and JudgeBot.
3. Check whether the Wizards patent has become a product.
4. Per `discovery-conventions.md`, decide what evidence says a judge would use ours over these before building.
