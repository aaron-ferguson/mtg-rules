# Validation against judge rulings

Our answers are tested against rulings published elsewhere. **Other sources are test oracles, never sources of
truth:** rule text comes only from the official documents in `sources/`. A disagreement is a question for the
repository owner, not an automatic fix.

## Source policy (owner decision, 2026-12-05)

Enforced by `scripts/check_cases.py` through [sources.json](sources.json). A case from a domain that is not listed is rejected.

| Tier | Sources | How it is used |
|---|---|---|
| **Authoritative** | Wizards documents and release notes, Gatherer, Scryfall (Oracle text and official rulings) | Treated as correct. Disagreement means our data or tooling is wrong |
| **Credentialed** | [Cranial Insertion](https://www.cranial-insertion.com/), [Magic Judges blogs](https://blogs.magicjudges.org/) (Name the Rule, Rules Tips, JAR blog) | Often but not always right. Compared with our answer; **every disagreement is raised to the owner** for joint review |
| **Blocked** | Reddit (including r/mtgrules datasets), forums, anonymous Q&A, anything unvalidated | Never used |

**Outdated rulings.** A correct ruling under an older rules version can mislead the system. The checker translates
the source's rule numbers to current ones (`curated/id_moves.json`), flags cases whose cited rules changed after
the source was published (`audit/changes/`), and flags sources older than the change history we track.
Prefer sources published after the current rules' effective dates.

**Copyright.** Store the question and the source's ruling **in our own words**, with a link back. Do not copy articles.

**Exception: real player wording (owner decision, 2026-12-12).** To test card finding on how real players phrase
questions, a test set may keep a source's original question text in a gitignored `*_local.jsonl` file used only for
scoring. It is never committed or distributed; the committed file holds the link, the card names and our own
restatement of the answer.

## REL scope (owner decision, 2026-12-05)

Game rules are identical at every REL; only the consequences of breaking them differ. Casual events therefore need no
separate rulings corpus. What is tested is that a proposed consequence fits the REL: `tests/rel_scenarios.json`,
the REL tests in `mcp/src/test/tools.test.ts`, and the MCP `check_ruling_scope` tool.

## Case format (`cases.jsonl`, one JSON object per line)

```json
{"id": "ci-2026-11-20-03",
 "source_url": "https://www.cranial-insertion.com/article/...",
 "source_published": "2026-11-20",
 "rel": "regular",
 "cards": ["Card Name"],
 "question": "Situation, in our words",
 "source_ruling": "What the source concluded, in our words",
 "source_cites": ["CR 603.3"],
 "our_ruling": "What our tools conclude",
 "our_cites": ["CR 603.3", "JAR Common Issues: missed-trigger"],
 "verdict": "pending | agree | partial | conflict",
 "notes": "",
 "resolution": {"date": "2026-12-06", "decision": "Source outdated: CR 603.3 changed 2026-11-06; ours stands"}}
```

`source_cites` keeps the numbers the source used; the checker maps them to current ids. Card text always comes
from Scryfall/Gatherer (`get_card`), never from the article.

## Workflow

1. Collect cases from allowed sources (recent first). Restate them in our own words. **Check each restatement
   against the original question:** the pilot's only disagreement came from a restatement that borrowed a detail
   ("or graveyard") from the source's answer. Note that Cranial Insertion has published nothing since 2025-07-14,
   so all its rulings predate the rules history we track.
2. Answer each with our tools only (MCP `judge_ruling` procedure, or `get_rule` / `search_rules` / `get_card`),
   without looking at the source's answer first. Record `our_ruling`, `our_cites` and the `verdict`.
3. Run `make cases`. It rejects policy violations and writes [REVIEW.md](REVIEW.md):
   conflicts and partial agreements, outdated-risk cases, resolved cases and rejections.
4. Review the conflicts with the owner. Record the outcome in `resolution`. Possible outcomes:
   - our data or tooling was wrong → fix it (`curated/`, `scripts/`, search), add a scenario to `tests/scenarios.json`;
   - the source is outdated or wrong → keep ours and note why;
   - genuinely unclear → leave it in review.

Never change rule text or curated judge data because a credentialed source disagrees, until the owner has reviewed it.
