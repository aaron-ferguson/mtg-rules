# Appeals and donations

Status: proposal, 2026-12-07. Replaces the paid "Judge! Pro" tier. Sources and verbatim quotes are in
[../reference/donations-and-appeals-research.md](../reference/donations-and-appeals-research.md) and
[../reference/legal-and-store-research.md](../reference/legal-and-store-research.md). Not legal advice.

## Summary

- The app is free. Every ruling the engine gives, all rules text, and all card data are free, offline where possible,
  and never behind a payment.
- **Appeal the ruling** is a second opinion, answered by one call to Claude Haiku 5.5. It is free with a fair-use
  limit that is **the same for everyone**.
- **Support Judge!** replaces "Get Pro" in the same places. Donations are one-off tips that unlock nothing except
  an optional cosmetic thank-you.
- Disclose the AI on the appeal screen. The button can say "Appeal the ruling"; the screen cannot hide that an AI
  answers it.

## Your assumptions, checked

| Assumption | Verdict | Why |
|---|---|---|
| Scryfall is fine because we won't paywall Scryfall images or data | **Mostly true.** It becomes false if appeals are sold | Scryfall's terms: "You may not 'paywall' access to Scryfall data". An appeal answer that quotes Oracle text or rulings would be Scryfall data behind a payment. Fix: answers cite cards and link to the free card page instead of reproducing their text, and appeals stay free. |
| Selling extra appeals is fine because you pay for our engine, not for Scryfall | **Not safe.** The stores allow it; Wizards' Fan Content Policy is the problem | The FCP says you can't require payment to access your Fan Content. An appeal answer explains Wizards' rules and card text, so it is very likely Fan Content. "You pay for compute" is a fair argument, but it isn't in the policy, and Wizards can object at any time (Delver Lens was pulled from Google Play after a Wizards claim). Paid apps like MagicJudge show tolerance, not permission. |
| "Supporters get more appeals" avoids the problem | **No** | It is the same as selling appeals. Apple would also require it to go through in-app purchase (3.2.1(vii)). |
| The app is free if you never appeal | **True**, and it is the right line to hold | Keep the engine's ruling, rules and cards free and identical for everyone. |
| We don't need to label it AI | **Partly.** No "AI" on the button is fine; no disclosure at all is not | Anthropic's Usage Policy requires telling users they are "interacting with AI rather than a human" at the start or in the interface. The EU AI Act transparency duty applies from 2 Aug 2026. Apple 5.1.2(i) needs consent before sharing data with a third-party AI. "Appeal" makes this more important: at a real event an appeal goes to a human Head Judge. |

Safe ways to use money for appeals:

1. Donations fund a **shared monthly pool** ("donations keep appeals free for everyone"). No individual gets more.
2. Ask Wizards in writing whether paid appeal credits are acceptable. A "no" before launch is cheap; a takedown after
   launch is not.

## Appeal design ("very tight controls")

One request in, one answer out. No chat, no tools, no browsing, no follow-up turns.

```
player text + engine's ruling ──▶ engine pre-retrieves evidence (rules, IPG/JAR text, Oracle, Scryfall rulings)
        ──▶ server: limits check ──▶ one Haiku 5.5 call (fixed prompt + evidence) ──▶ validator ──▶ answer
```

| Control | Setting |
|---|---|
| Model | `claude-haiku-5-5` only, server-side. The phone never holds an API key. |
| Effort / thinking | `effort: low`; thinking stays adaptive (default) but counts against `max_tokens`. |
| Output | Structured JSON (schema): `agrees_with_ruling`, `ruling`, `reason` (≤ 120 words), `cited_ids[]`, `confidence`, `out_of_scope`. |
| Grounding | The model sees only the evidence the engine retrieved (≤ 6K tokens) and may cite only ids from that list. The validator drops the answer if it cites anything else or a quote doesn't match the evidence. |
| Scope | Rejects non-Magic questions before the call (engine routes it OUT) and via `out_of_scope` after. Runs the same `check_ruling_scope` as the engine (no IPG penalties at Regular REL). |
| Input cap | Player text ≤ 600 characters (~150 tokens). Card names resolved by the engine, at most 5 cards. |
| Output cap | `max_tokens` 1,200. A truncated answer is discarded and the appeal is not counted. |
| Refusal | Haiku 5.5 has no automatic fallback. On `stop_reason: refusal` show "This appeal couldn't be reviewed" and don't count it. |
| Prompt caching | System prompt + rules digest (~3K tokens) cached as the prefix. |
| Kill switch | Remote flag turns appeals off in seconds; the app falls back to the engine's ruling and a "call a judge" message. |
| Logging | Store question, evidence ids, answer and token usage for 30 days for quality review; no account data needed. |

## Limits

Identity before accounts: anonymous install id, verified with App Attest (iOS) / Play Integrity (Android), plus a
per-IP rate limit. Accounts later carry the same limits.

| Limit | Value | Notes |
|---|---|---|
| Appeals per player per day | **3** | One bad ruling at a table rarely needs more. |
| Appeals per player per month | **20** | |
| Tokens per appeal | ≤ 8,000 input, ≤ 1,200 output | Enforced per call, so no player can run long prompts. |
| Tokens per player per month | ≤ 160,000 input, ≤ 24,000 output | Equals 20 maximum-size appeals; shown as appeals, never as tokens. |
| Global monthly budget | **$25 at launch** (≈ 19,000 appeals) | Hard stop at 100%, alarms at 50% and 80%. Raise it as donations come in. |
| Abuse | > 3 refused or out-of-scope appeals in a day locks appeals for that install for 24 h | |

These are the same for donors and non-donors. When the global pool runs out, show "Appeals are paused until
\<date\>; the engine's ruling still works."

### Cost math (Haiku 5.5: $0.10 per million input tokens, $0.50 per million output, ≤ 100K-token prompts)

| Part | Tokens | Cost |
|---|---|---|
| Cached prefix read (0.1×) | 3,000 | $0.00003 |
| Uncached input (evidence + question) | 5,000 | $0.00050 |
| Output (including thinking) | 1,200 max | $0.00060 |
| **Worst-case appeal** | | **≈ $0.0012** |

| Scenario | Appeals / month | Cost / month |
|---|---|---|
| 1,000 monthly users, 20% appeal 3× | 600 | ≈ $0.75 |
| 5,000 monthly users, 20% appeal 3× | 3,000 | ≈ $4 |
| 5,000 users all hitting the monthly cap (abuse) | 100,000 | ≈ $120, capped at the $25 pool |

Cost isn't the real risk; abuse and wrong answers are. Donations at 0.1–2% of users giving $5–10 cover this many
times over, so the limits are mainly there to stop bots and to keep appeals a second opinion, not a chat.

## Donation design

Placed where Pro used to be: the Settings row, the About screen, and the sheet that held the paywall.

- **Label:** "Support Judge!". Body: "Judge! is free and has no ads. Appeals cost real money to run; donations keep
  them free for everyone."
- **Amounts:** one-time consumable tips at $2.99 / $4.99 / $9.99, middle one highlighted. Monthly "Sustainer" later,
  only if people ask.
- **Asks:** the Settings row is always there. At most **two** in-app asks, ever, each dismissible with a neutral
  "Not now": the first after the 10th helpful ruling or after an appeal rated helpful, and never during a dispute,
  never before an answer, never blocking. Almost all donors give on the first or second ask (Wikimedia).
- **Transparency:** "This month: appeals cost $X; donations covered $Y." Updated automatically or not shown at all.
- **Thank-you:** cosmetic only (supporter badge, alternate icon, thank-you screen).
- **Payment rails:** in-app purchase on both stores (outside the US App Store, and on Google Play, tips must use
  store billing). Ko-fi/Patreon only on the website. Store fee 15% under the small-business programmes.
- **Expectations:** 0.1–2% of active users ever donate; average gift $5–10. At 5,000 monthly users, about 5–100
  donors.

## AI disclosure (the minimum)

1. **Appeal screen, above Submit, every time:** "Appeals are answered by an AI assistant, not a human judge. It can be
   wrong; check the cited rules. Not an official ruling."
2. **First appeal only, consent sheet:** "Your appeal text is sent to Anthropic (Claude), a third-party AI service.
   [Privacy policy] [Allow] [Cancel]."
3. **Answer header:** "AI review · not an official ruling", with links to the cited rules.
4. **Metadata:** `ai_generated: true` on stored, shared and exported answers.
5. **Store listing and About:** one line saying appeals use AI (Claude).

## Before launch

- Write to Wizards (fan content) and Scryfall describing the free app, the free appeals and the donation tips.
- Read EU AI Act Article 50 and the Commission's guidelines directly (the research could only reach summaries).
- Check Anthropic's supported regions for each launch country.
- Privacy policy names Anthropic; App Store privacy labels and Play data-safety form list the appeal text.
