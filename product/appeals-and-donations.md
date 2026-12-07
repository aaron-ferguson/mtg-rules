# AI judge appeals and donations

> **Tabled (owner, 2026-12-07).** The AI feature is on hold: it is unlikely to pay for itself, and the owner doesn't
> want a hobby to become a money sink. The engine must get better without AI
> ([engine-accuracy-ideas.md](engine-accuracy-ideas.md)). Donations still apply. This file records the design and the
> reasoning in case AI appeals come back.

Status: proposal with owner decisions, 2026-12-07; **tabled** (see above). Replaces the paid "Judge! Pro" tier. Sources and verbatim quotes are in
[../reference/donations-and-appeals-research.md](../reference/donations-and-appeals-research.md) and
[../reference/legal-and-store-research.md](../reference/legal-and-store-research.md). Not legal advice.

## Summary

- The app is free. Every ruling the engine gives, all rules text, and all card images and data (Scryfall) are free,
  shown before any appeal, and never behind a payment.
- **AI judge appeals** are a second opinion, answered by one call to Claude Haiku 5.5. Every player gets a free
  allowance; players who want more can buy extra AI judge appeals (the extra AI usage).
- **Support Judge!** replaces "Get Pro" in the same places. Donations are one-off tips that unlock nothing except
  an optional cosmetic thank-you.
- The name says it: the button reads **"AI judge appeal"**, and the screen says it is not a human judge.

## Owner decisions (2026-12-07)

| Topic | Decision | What the build must do |
|---|---|---|
| Scryfall | Card images and data are always free, shown with the engine's ruling and before any appeal. Not in question. | Keep card data out of anything purchasable as a product: the purchase buys AI usage, never card access. Answers link to the card page. |
| Extra appeals | Paid packs of extra AI judge appeals are allowed: the purchase is extra AI usage, on top of a free allowance. The engine's ruling, rules and card data stay free. | Store in-app purchase (consumable); purchased appeals never expire (Apple 3.1.1); server-side ledger; price shown before purchase. |
| AI label | Call the feature **"AI judge appeal"**. | Disclosure, consent and answer tag below. |
| Budget | **$5 a month global budget during testing.** | Hard stop and alarms (below). |

Recorded risk (research, not a blocker): Wizards' Fan Content Policy says fans can't be charged to access fan
content, and Wizards could read paid appeals that way. Framing the purchase as AI usage on top of a free allowance,
with everything else free, is the strongest version of the owner's position. A short note to Wizards before paid
packs go live would settle it cheaply. Research and quotes:
[../reference/donations-and-appeals-research.md](../reference/donations-and-appeals-research.md), section C.

## Paid tiers: owner proposal and pushback (2026-12-07, recorded before tabling)

Owner proposal: sell "AI judge tiers"; players choose how much they need per month; purchases final and
non-refundable; unused credits expire after a year (covers competitive seasons and avoids holding money that isn't
earned yet); a generous mindset: offer more value, don't hunt for money.

Pushback (from the research files):

1. **Credits that expire are not allowed on iOS.** Apple 3.1.1: "Any credits or in-game currencies purchased via
   in-app purchase may not expire." One-off packs would have to never expire. The fit for "how much per month" is an
   **auto-renewing monthly subscription tier** (e.g. Free 20/month, $1.99 for 60, $4.99 for 200; allowance resets
   monthly; cancel any time): each month's fee pays for that month, so there is no unearned balance.
2. **"Final and non-refundable" can't be promised.** Apple and Google decide refunds and claw the money back; EU/UK
   buyers have a statutory right to withdraw from digital purchases. Honest wording: "Purchases are handled by the
   App Store / Google Play under their refund policies."
3. **The Fan Content Policy names subscriptions:** "You can't require payments, surveys, downloads, subscriptions …
   to access your Fan Content." "Extra AI usage" is a reasonable framing, but the player receives a rules
   explanation and Wizards reads its own policy. A subscription is closer to that wording than packs; write to
   Wizards first.
4. No pushback on Scryfall (always free, shown before any appeal) or on the name "AI judge appeal"; add "unofficial"
   so it isn't read as the Magic Judges program.

Generosity rules if this returns: refused, failed or truncated appeals never count; a free allowance big enough that
most players never pay; no upgrade prompt mid-dispute; never push a tier above past use; one-tap cancel.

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
| Free AI judge appeals per player per day | **3** | One bad ruling at a table rarely needs more. |
| Free AI judge appeals per player per month | **20** | |
| Paid extra appeals | Packs, e.g. 10 for $0.99 (≈ $0.012 of AI cost; store keeps 15%) | Never expire; used after the free allowance; still capped at 20 a day for abuse. Before accounts, the ledger is tied to the install, so say purchases need an account to survive a reinstall. |
| Tokens per appeal | ≤ 8,000 input, ≤ 1,200 output | Enforced per call, so no player can run long prompts. |
| Tokens per player per month | ≤ 160,000 input, ≤ 24,000 output | Equals 20 maximum-size appeals; shown as appeals, never as tokens. |
| Global monthly budget | **$5 during testing** (≈ 4,000 worst-case appeals); revisit at launch | Covers free appeals. Hard stop at 100%, alarms at 50% and 80%. Raise it as donations and purchases come in. |
| Abuse | > 3 refused or out-of-scope appeals in a day locks appeals for that install for 24 h | |

Donating doesn't change the limits. When the free budget runs out, show "Free AI judge appeals are paused until
\<date\>; the engine's ruling still works." Purchased appeals keep working: they pay for their own AI usage.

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
| 5,000 users all hitting the monthly cap (abuse) | 100,000 | ≈ $120, capped at the $5 budget |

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

1. **Appeal screen, above Submit, every time:** "AI judge appeals are answered by an AI, not a human judge. It can be
   wrong; check the cited rules. Not an official ruling."
2. **First appeal only, consent sheet:** "Your appeal text is sent to Anthropic (Claude), a third-party AI service.
   [Privacy policy] [Allow] [Cancel]."
3. **Answer header:** "AI review · not an official ruling", with links to the cited rules.
4. **Metadata:** `ai_generated: true` on stored, shared and exported answers.
5. **Store listing and About:** one line saying appeals use AI (Claude).

## Before launch

- Write to Wizards (fan content) and Scryfall describing the free app, the free allowance plus paid extra AI judge appeals, and the donation tips.
- Read EU AI Act Article 50 and the Commission's guidelines directly (the research could only reach summaries).
- Check Anthropic's supported regions for each launch country.
- Privacy policy names Anthropic; App Store privacy labels and Play data-safety form list the appeal text.
