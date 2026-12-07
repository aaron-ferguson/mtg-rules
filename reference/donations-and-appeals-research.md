Hand-written research notes (not generated). Not legal advice. Researched 2026-12-07.

# Judge! app: donations, paid appeal credits, and disclosing the AI appeal feature

Briefing for the owner. It follows on from [legal-and-store-research.md](legal-and-store-research.md), which covers
the Fan Content Policy (FCP), Scryfall terms, store IP rules, minors and Anthropic terms. That file is not repeated
here except where a point changes. Planned model: everything free (rules text, card data and images from Scryfall,
rule-engine rulings), an optional **donation**, and an **"Appeal the ruling"** feature that sends the case to Claude
Haiku, with a limited number of free appeals per player and possibly paid appeal credits.

## How to read this file

Same labels as the earlier briefing:
- **Primary (read)**: page opened directly on 2026-12-07; quote copied from it.
- **Search snippet**: wording from a search-engine summary of the page, not the page itself. A lead, not a quote.
- **Secondary**: a third party (law firm, news, forum) describing the source.
- **Memory**: background knowledge, not checked today.

**Access limits (again).** This session's network blocked: `company.wizards.com` (FCP), `web.archive.org` (so no
archived FCP either), `scryfall.com` (API docs), `support.google.com` and `play.google.com/about` (Play policies; the
latter redirects to the former), `artificialintelligenceact.eu`, `ai-act-service-desk.ec.europa.eu`,
`digital-strategy.ec.europa.eu`, `europarl.europa.eu` (EU AI Act text, FAQ, press release), `meta.wikimedia.org`,
`blog.joinmastodon.org`, `www.revenuecat.com`, `www.taylorwessing.com`. Read directly: Apple App Review Guidelines,
Anthropic Usage Policy (AUP) and Commercial Terms. Everything else below is search snippet or secondary. Items to
re-read once those hosts are allowed are listed under each "Open questions".

---

## A. Donation UX: what actually produces donations

### What the sources say

**Conversion data (all weak; no rigorous study of in-app tip jars was found):**

| Source | Figure | Label |
|---|---|---|
| Kamibox (game "Okay?") pricing experiment, https://www.pocketgamer.com/articles/064302/r/ | "about two percent of players were willing to pay" for IAPs that gave nothing ("more like a virtual tip jar") | Search snippet of news report |
| Mastodon 2024 annual report, https://joinmastodon.org/reports/Mastodon%20Annual%20Report%202024.pdf | fewer than 1% of users donate regularly; donations rose from €545k (2023) to €2,111k (2024); recurring small donors gave €249k | Search snippet |
| Mastodon in-app banner (July 2025), https://blog.joinmastodon.org/2025/07/a-nudge-to-fund-our-future/ | dismissible banner, only for accounts active at least four weeks, separate from the Donate button in settings; no results published | Search snippet |
| Thunderbird, https://blog.thunderbird.net/2023/05/thunderbird-is-thriving-our-2022-financial-report | growth credited to an "in-app donations appeal" launched end of 2022; 2022: $6.44M; 2024: $10.3M from "more than 539,000 transactions from more than 335,000 individual donors" (so roughly $19 per transaction, $31 per donor, my arithmetic) | Search snippets |
| LibreOffice marketing list, https://listarchives.libreoffice.org/global/marketing/2023/msg00065.html | Thunderbird had about "1 donation every 30 downloads" | Secondary (mailing-list post) |
| Wikimedia FY2024-25, https://meta.wikimedia.org/wiki/Fundraising/2024-25_Report | average donation US$10.15; FY2023-24 report attributes falling averages partly to more recurring gifts, "typically smaller than a one-time gift" | Search snippet |
| Wikimedia FY2022-23 report | "over 75% of donors donate the first or second time they see a fundraising banner"; 2016-17 report: donations "dropped off significantly once a reader had seen a banner twice" | Search snippets |
| Wikimedia 2010 banner test, https://meta.wikimedia.org/wiki/Fundraising_2010/Banner_testing | one banner's donation rate 0.15% of impressions | Search snippet |
| Indie Hackers post, https://www.indiehackers.com/post/1-4206-conversion-rate-on-buy-me-a-coffee-1ed21a2288 | 1 supporter per 4,206 visits (0.024%) on a Buy Me a Coffee page | Secondary (anecdote) |
| Indie Hackers comment | a tip jar pays rent only above "~5-10k monthly actives at 1-2% tip rate" | Opinion, unsourced |
| Buy Me a Coffee data quoted by voxbooster.com | average tip $4.85 | Secondary, untraceable |
| creatorrevenuecalculator.com | typical Ko-fi one-time donation $3–7 | Secondary, unsourced |

**Patterns from named programmes:**
- **Signal** (https://signal.org/blog/become-a-signal-sustainer/, search snippets): in-app donations through Apple Pay /
  Google Pay; monthly tiers $5, $10, $20, each giving a profile **badge**; a one-time "Boost" with its own badge;
  badges expire 45 days after a donation; payments not linked to the account. No donor counts published.
- **Mastodon**: Donate button in settings plus a separate, dismissible, eligibility-gated banner (see table).
- **Thunderbird**: an annual in-app appeal page shown once (memory: at an update/start-up), credited for most growth.
- **Wikimedia**: very few exposures; most donors give at the first or second ask; small suggested amounts.

**Platform fees for off-store links (web build, US storefront):** Ko-fi says it charges "0% platform fees on one-time
donations" (search snippet of https://ko-fi.com/patreon; payment processor fees still apply). Buy Me a Coffee: 5%
(secondary). Patreon: 10% standard fee for pages published after 4 August 2025 (secondary). GitHub Sponsors: not
verified today (memory: no fee for personal accounts).

**Dark patterns to avoid.** FTC staff report "Bringing Dark Patterns to Light" (September 2022,
https://www.ftc.gov/system/files/ftc_gov/pdf/P214800%20Dark%20Patterns%20Report%209.14.2022%20-%20FINAL.pdf; search
snippet; ftc.gov not read) covers emotional appeals, hidden terms and junk fees. A 2024 FTC-led international sweep
(secondary, Yahoo News) defines **nagging** ("repeatedly asking the consumer to perform some sort of action") and
**confirmshaming** ("using language to evoke an emotion to manipulate the consumer's decision-making process", e.g.
"I don't want to miss out, subscribe me!").

**How MTG community tools fund themselves:**
- **Scryfall**: paid memberships and Patreon at first; a November 2018 TCGplayer partnership replaced paid
  memberships and let the founder work full time; affiliate/purchase links reduced to TCGplayer, Cardmarket and
  Cardhoarder; site still shows Donate and Patreon links (search snippets: hipstersofthecoast.com, scryfall.com blog).
- **EDHREC**: display ads and custom ad campaigns ("cost per click, cost per impression, and/or affiliate %"), Card
  Kingdom affiliate partnership since 2017 ("Purchases made after clicking these links will automatically send us at
  EDHREC a portion of the money"), sponsors (Card Kingdom, TCGplayer, alter sleeves), Patreon $2 and $5 tiers with
  "Ad-free website layout • Card art selector • Access to 'Load More' on Recs" (search snippets of edhrec.com).
- **Draftsim**: Patreon "removes all ads on our simulator, all of our articles, and in our daily Magic newsletter"
  (snippet). **MythicHub**: supporter tiers are cosmetic; core tools free and ad-free (snippet). **Playgroup.gg**:
  subscriptions remove ads (snippet). **MTG Arena Zone**: Premium $2/month, no ads (snippet). **ManaBox**: "PRO"
  subscription via App Store / Google Play gating features (snippet of manabox.app).
- **17lands**: patron perks exist (third-party mirror) but contents not verified. **Moxfield, Archidekt, Cranial
  Insertion**: nothing found in this session.
- **FCP** (search snippets of company.wizards.com, "Last Updated: November 15, 2017"): "You can, however, subsidize
  your Fan Content by taking advantage of sponsorships, ad revenue, and donations—so long as it doesn't interfere
  with the Community's access to your Fan Content." FAQ: "My Fan Content is free to access, but may I take donations
  or derive ad revenue? A: Yep!" Wizards is OK with "donations on sites like Patreon". Affiliate links are **not**
  named in the snippets; they look closest to "ad revenue" and are widely used (EDHREC, Scryfall), but that is an
  inference.

### What it means for Judge!

- **Expect small numbers.** Across the evidence, roughly **0.1–2% of active users ever donate**, average gift
  **~$5–10** for tip-style asks (Wikipedia ~$10, BMaC ~$5 unverified), with outliers like Thunderbird (~$30 per donor
  per year) that have very loyal users and a once-a-year in-app appeal. At 5,000 monthly users that is perhaps
  5–100 donors. Plan the LLM budget around that, not around hope.
- **Placement**: (1) a permanent, quiet "Support Judge!" row in Settings/About; (2) **one contextual ask after a
  success**: e.g. after the user has received N useful rulings (say 10) or after an appeal answer they rated
  helpful, a dismissible card. Never during a live game dispute, never before an answer, never blocking.
- **Frequency**: Wikimedia's data says almost all donors give at the first or second ask. So: show the contextual card
  at most **twice ever**, then never again unless the user opens Support. Mastodon's "active for four weeks" gate is a
  good model for timing the first ask.
- **Wording**: plain and specific beats cute. "Support Judge!" as the label; body text explains what money pays for
  ("Appeals cost real money to run. Donations keep them free for everyone."). "Tip jar" is fine on iOS (Apple's own
  word); "Buy me a coffee" reads as personal and casual, fine for a solo project. Avoid guilt ("Don't you care about
  judges?") and confirmshaming decline buttons; use a neutral "Not now".
- **Amounts**: three one-time tiers, e.g. **$2.99 / $4.99 / $9.99** (store price points), middle one pre-highlighted.
  Recurring support is where lasting revenue comes from (Mastodon, Wikimedia) but needs a subscription product with
  extra store rules; start one-time only, add a monthly "Sustainer" later if there is demand.
- **Transparency**: a simple "This month: appeals cost ~$X, donations covered $Y" line or bar works well for a
  shared-cost story and is honest. Keep it factual and updated (stale bars look abandoned). Don't fake urgency.
- **Thank-you rewards**: cosmetic only (a supporter badge, alternate app icon, a thank-you screen). Signal's badges are
  the model. See section C before giving supporters **more appeals**.
- **MTG-specific funding that fits the FCP**: donations/Patreon (explicitly allowed), sponsorship (allowed), ads
  (allowed, but would clash with a calm judge tool and bring tracking/privacy-label work). Affiliate card links
  (TCGplayer/Card Kingdom) are a common fit with card lookups; FCP-compatible by analogy to ad revenue (inference).

### Open questions

- Re-read the live FCP and FAQ for the exact donations/Patreon wording (blocked here).
- Wikimedia and Thunderbird reports for donor rates (blocked here).
- Measure your own rate: log impressions and donations of the contextual card (privacy-friendly counts only).

---

## B. App store rules for donations and tips

### What the sources say

**Apple** (primary, https://developer.apple.com/app-store/review/guidelines/, read 2026-12-07):
- 3.1.1: "If you want to unlock features or functionality within your app, (by way of example: subscriptions,
  in-game currencies, game levels, access to premium content, or unlocking a full version), you must use in-app
  purchase."
- 3.1.1: "Apps may use in-app purchase currencies to enable customers to "tip" the developer or digital content
  providers in the app."
- 3.1.1(a): link-out entitlements "are not required for developers to include buttons, external links, or other calls
  to action in their United States storefront apps." "In all other storefronts, except for the United States
  storefront, where this prohibition does not apply, apps and their metadata may not include buttons, external links,
  or other calls to action that direct customers to purchasing mechanisms other than in-app purchase."
- 3.1.3: apps in that section "cannot, within the app, encourage users to use a purchasing method other than in-app
  purchase, except for apps on the United States storefront ... Developers can send communications outside of the
  app to their user base about purchasing methods other than in-app purchase."
- 3.2.1(vi): "Approved nonprofits may fundraise directly within their own apps or third-party apps, provided those
  fundraising campaigns adhere to all App Review Guidelines and offer Apple Pay support."
- 3.2.1(vii): "Apps may enable individual users to give a monetary gift to another individual without using in-app
  purchase, provided that (a) the gift is a completely optional choice by the giver, and (b) 100% of the funds go to
  the receiver of the gift. However, a gift that is connected to or associated at any point in time with receiving
  digital content or services must use in-app purchase."
- 3.2.2(iv) (unacceptable): "Unless you are an approved nonprofit or otherwise permitted under Section 3.2.1 (vi)
  above, collecting funds within the app for charities and fundraisers. Apps that seek to raise money for such causes
  must be free on the App Store and may only collect funds outside of the app, such as via Safari or SMS."
- Small Business Program: "a reduced commission rate of 15% on paid apps and In-App Purchases" for developers under
  US$1 million (search snippet of https://developer.apple.com/app-store/small-business-program/).

**US court cases** (secondary):
- Epic v. Apple: December 2025 Ninth Circuit upheld the contempt finding but said a total ban on any commission for
  linked-out purchases was overbroad and remanded; Apple may seek a commission limited to costs "genuinely and
  reasonably necessary"; April 2026 the Ninth Circuit lifted a stay (MacRumors 2025-12-11 and 2026-04-29). Current
  rate status as of December 2026 **not verified**. Apple's guideline text above still says link-outs are allowed on
  the US storefront.
- Epic v. Google: injunction required Google to allow external links and alternative payments in the US from
  October 22, 2025 (Supreme Court denied a stay). Google's help page (search snippet of support.google.com answer
  15582165) says that from a July 22, 2026 notice, US developers in the external-links and alternative-billing
  programs "will need to report transactions ... and pay the relevant service fees". A November 2025 filing proposed
  fees capped at 20% on external-link payments (court exhibit snippet). Final fee level **not verified**.
- EU DMA: Apple's EU alternative terms and Google's EEA programmes exist (memory); not researched further, since a
  donation via IAP is simplest everywhere.

**Google Play** (search snippets of https://support.google.com/googleplay/android-developer/answer/9858738; page not
read):
- "Play-distributed apps requiring or accepting payment for access to in-app features or services, including any app
  functionality, digital content or goods (collectively "in-app purchases"), must use Google Play's billing system for
  those transactions."
- Billing must not be used where "payments include peer-to-peer payments, online auctions, and tax exempt donations."
- An enforcement notice quoted in an AnkiDroid Google Group post (secondary): "If the organization is not a tax-exempt
  organization, you must remove the donation functionality from your app or use Google Play's in-app billing system".
- Fees: 15% on the first US$1M of annual earnings (search snippet of Google help answer 112622), with a new fee
  structure being rolled out for US/EEA/UK; check the current table.

### What it means for Judge!

| Channel | Tip/donation that unlocks nothing | Donation that gives anything digital (badge, icon, extra appeals) |
|---|---|---|
| iOS, US storefront | IAP tip, **or** an external Ko-fi/Patreon link (allowed by 3.1.1(a) today; commission status in flux) | IAP (3.2.1(vii) last sentence; 3.1.1) — external link allowed in US but the gated item must also exist as IAP to be safe |
| iOS, other storefronts | **IAP only** (no external donation link or call to action); Judge! is not a nonprofit or charity | IAP only |
| Android (Play), all countries | **Play Billing** (only tax-exempt donations are exempt); US external-link programme exists but needs enrolment and fees | Play Billing |
| Web/PWA test version | Ko-fi, Buy Me a Coffee, GitHub Sponsors, Stripe link: no store rules apply | Same, but FCP issues in section C still apply |

- Simplest compliant design: **consumable IAP "tips"** at three price points on both stores, labelled as tips that
  unlock nothing. Net about 85% after the 15% small-developer rate.
- Do **not** show a Ko-fi/Patreon link inside the store apps outside the US storefront. Region-switching the link
  is possible on iOS (storefront API) but adds review risk for little gain. Mentioning Ko-fi on the website, in the
  store description's support URL, or in email is fine (Apple 3.1.3 allows outside communications).
- 3.2.1(vii) does not help: it covers user-to-user gifts with 100% passed through; Ko-fi/Stripe take fees and the
  developer is the app owner.

### Open questions

- Current Apple US link-out commission (district court remand) and Google's US external-link fee level in December
  2026.
- Read the Google Play Payments policy page directly (blocked) to confirm there is no tips-specific exception.

---

## C. Selling appeal credits

### What the sources say

**Store rules** (Apple primary, as above):
- Consumable IAP "credits" are allowed; 3.1.1: "Any credits or in-game currencies purchased via in-app purchase may
  not expire, and you should make sure you have a restore mechanism for any restorable in-app purchases."
- Loot-box rule ("randomized virtual items ... must disclose the odds") does not apply: an appeal is not a random item.
- Google: selling virtual currency or credits in-app must use Play Billing ("if these points (or other types of
  virtual currency) are sold in-app, Google Play's billing system must be used", search snippet).

**FCP** (search snippets / secondary; official page blocked):
- "Your Fan Content must be free for others (including Wizards) to view, access, share, and use without paying you
  anything" (secondary).
- "You can't require payments, surveys, downloads, subscriptions, or email registration to access your Fan Content"
  (secondary).
- Donations, ads and sponsorship allowed "so long as it doesn't interfere with the Community's access to your Fan
  Content" (snippet).
- TechCrunch summary (secondary): creators may earn "through sponsorships, ad revenue and donations, but they cannot
  paywall any content". Kluwer Copyright Blog (secondary): "per the Fan Content Policy 'FREE means F-R-E-E'".
- "If your Fan Content isn't covered by this Policy, you'll need our prior, written approval" and silence is not
  approval (snippet).
- **No Wizards statement on apps charging for features was found.** Market practice: MTG Guide Premium, MagicJudge Pro
  (paid AI judge app), TopDecked Premium, ManaBox PRO, EDHREC's "Load More" Patreon perk, MTG Arena Zone Premium all
  charge for something. That shows tolerance, not permission.

**Scryfall** (official docs blocked; secondary quotes from the earlier briefing): "You may not "paywall" access to
Scryfall data." "You may not require anyone to make payments, take surveys, agree to subscriptions, rate your
content ..." Scryfall says its data and images are governed by the FCP (snippet).

**Anthropic Commercial Terms** (primary, effective Jun 17, 2025): customers may build products for "customers and
end users", but may not "resell the Services except as expressly approved by Anthropic". Selling credits for an
app feature is normally building a product, not reselling the API; selling raw access (e.g. a free-form chat with
Claude priced per message) is closer to resale (my reading, not legal advice).

### What it means for Judge!

**Is an appeal answer Fan Content?** Very likely, in Wizards' eyes: it quotes and explains Wizards' rules text and
card text. So "pay to get more appeals" is "payment to access Fan Content". The counter-argument (you pay for compute,
and the same rules text is free elsewhere in the app) is reasonable but **is not in the FCP text**.

| Design | FCP risk | Scryfall risk | Store fit | Notes |
|---|---|---|---|---|
| Tip unlocks nothing; appeals free with a fair-use limit for everyone | **Low** | Low | IAP tip | Cleanest. Limit framed as cost control, same for all |
| Donations raise a **shared community pool** (e.g. "this month's appeals: 2,000 of 2,600 used; donations add more"); no individual benefit | **Low–Med** | Low | IAP tip | Money subsidises access for everyone, which matches "subsidize ... so long as it doesn't interfere with access". Keep per-user free limits identical for donors and non-donors |
| Supporters get a cosmetic badge/icon only | Low | Low | IAP (digital item) | Fine |
| Supporters get badge **plus more personal appeals** as a "thank-you" | **Med–High** | Med | Must be IAP (3.2.1(vii)) | Substantively the same as selling appeals; calling it a gift does not change it |
| Sell appeal credits (consumable IAP) | **High** (text) / tolerated in practice | **Med–High** if answers include Scryfall card text not otherwise free | IAP consumable, non-expiring | Precedents (MagicJudge Pro, MTG Guide) exist; Wizards can object any time |
| Ask Wizards for written approval of paid credits | Removes risk if yes | — | — | A "no" is useful before launch |

- **Scryfall**: if an appeal answer contains Oracle text or rulings from Scryfall and the answer is paid, that is
  arguably paywalled Scryfall data. Design so it is not: (a) every card reference in an answer links to the free card
  page in the app, which shows the same Oracle text and rulings to anyone, without account; (b) the appeal prompt sends
  card text to the model but the answer **cites** rather than reproduces it; (c) best: don't sell appeals at all.
- If credits are ever sold: purchased credits must **never expire** (3.1.1), free monthly allowance can reset; keep a
  server-side ledger (consumables are not restorable by the store; without accounts, a reinstall would lose them);
  show the price per appeal before purchase; refunds per store rules.
- Keep the rule-engine ruling, rules text, card data and images free and unaffected by credits, so the "appeal" is
  always an optional second opinion, never the only way to get an answer.

### Open questions

- Written question to Wizards: "Free app; optional AI second-opinion feature; can we sell extra uses?" Also to
  Scryfall support: "Card data appears in a metered feature but is always free elsewhere in the app; acceptable?"
- Lawyer: whether an LLM-generated explanation is Fan Content or an independent work (affects all of C).

---

## D. Not labelling the appeal feature as "AI"

### What the sources say

**Anthropic Usage Policy** (primary, https://www.anthropic.com/legal/aup, effective Nov 12, 2026; the fetch tool limited
quotes to short excerpts, so these are exact fragments):
- Consumer-facing chatbots and agents: "All consumer-facing chatbots or AI agents that communicate directly with
  external users must disclose" "to users that they are interacting with AI rather than a human." "This disclosure
  must be provided at a minimum at the beginning of each chat session or in the product interface." "The disclosure
  does not need to identify Anthropic, Claude, or the model used."
- Universal standards: prohibits using the models "to convince people they are interacting with a human when they are
  not", and "bots that claim to be human".
- High-risk disclosure (legal, medical, finance ... "Legal status and adjudication"): affected individuals "must be
  clearly told that AI was used to produce it." MTG rulings are a game, not legal adjudication, so this list probably
  does not apply; the chatbot rule does.
- Anthropic minors guidance (earlier briefing): organisations serving minors must tell users they are talking to AI.

**Anthropic Commercial Terms** (primary, effective Jun 17, 2025): "must notify its Users, that factual assertions in
Outputs should not be relied upon"; use must follow the Supported Regions policy (not read today).

**Apple 5.1.2(i)** (primary): "You must clearly disclose where personal data will be shared with third parties,
including with third-party AI, and obtain explicit permission before doing so." An appeal sends the user's typed
description (which can contain names or other personal data) to Anthropic, so a consent step naming third-party AI is
required before the first appeal.

**EU AI Act Article 50** (official text and Commission pages blocked; search snippets and law-firm notes):
- 50(1): providers must design AI systems "intended to interact directly with natural persons" so that people "are
  informed that they are interacting with an AI system, unless this is obvious from the point of view of a natural
  person who is reasonably well-informed, observant and circumspect, taking into account the circumstances and the
  context of use" (snippet of the AI Act Service Desk text).
- 50(5): the information must be given "in a clear and distinguishable manner at the latest at the time of the first
  interaction or exposure" (snippet quoting the Commission guidelines C/2026/6005). The guidelines reportedly accept
  "clear, prominently positioned labels or first-turn greetings" and reject "a very small snippet of text hidden in
  the footer" (Bundesnetzagentur summary, secondary).
- 50(2): providers of systems generating synthetic text must mark outputs as artificially generated in a
  machine-readable way (memory of the text; exceptions for "assistive function for standard editing" not confirmed).
- Dates: 50(1) applies **from 2 August 2026** (several secondary sources). The Digital Omnibus deal (provisional
  agreement 7 May 2026) reportedly moved the 50(2) marking deadline to **2 December 2026**, possibly only for systems
  already on the market before 2 August 2026; adoption details conflict between sources. **Either way, both duties
  apply to Judge! by its launch.**
- Who: law-firm notes (Stibbe, Travers Smith; secondary) say 50(1) is a **provider** duty, and an app that ships an AI
  feature under its own name is a provider even when the model is Anthropic's (TechTimes, secondary: "vendors cannot
  comply for you"). The Act applies to systems offered in the EU regardless of where the developer is (memory).

**US state laws** (secondary):
- **California SB 243** (companion chatbots, effective January 1, 2026): excludes bots used only for "customer service,
  business operations, productivity, internal research, or technical assistance" (Gunderson summary). A one-shot
  rules appeal is very unlikely to be a "companion chatbot".
- **California BOT Act** (Bus. & Prof. Code 17940-17943, 2019): bans using a bot to mislead about its artificial
  identity to incentivise a purchase or influence a vote (memory; statute not read). Relevant only if the appeal flow
  sells credits while implying a human.
- **Utah AI Policy Act** as amended by SB 226 (May 7, 2025): disclosure required when a consumer makes "a clear and
  unambiguous request" to know whether they are talking to AI; safe harbour if the AI "clearly and conspicuously
  discloses it is nonhuman at the outset" (Davis Polk, Perkins Coie summaries).
- **Maine LD 1727** (effective September 24, 2025): prohibits AI chatbots in trade or commerce that could mislead
  consumers into thinking they are interacting with a human, unless a clear and conspicuous disclosure is given
  (Cooley/Fenwick summaries).
- **Colorado**: SB 24-205 repealed and replaced by SB 26-189 (signed May 14, 2026, effective January 1, 2027), a
  narrower notice-based ADMT law; enforcement stayed pending xAI litigation (law-firm summaries). Not aimed at a game
  rules helper.
- **FTC**: the FTC Act's ban on deception applies to AI tools; guidance says don't misrepresent what a chatbot is or
  can do (blog "Chatbots, deepfakes, and voice clones: AI deception for sale", March 2023; secondary summaries only).

### What it means for Judge!

- **The button can say "Appeal the ruling".** No source requires the word "AI" on the entry button. All of them
  require a clear disclosure **before or at the first interaction** (AUP: "beginning of each chat session or in the
  product interface"; EU 50(5): "at the latest at the time of the first interaction").
- **Hiding it entirely is not allowed**, and "Appeal" makes disclosure more important: at a real event an appeal goes
  to a human Head Judge, so users will assume a person reviews it. Without a label it is not "obvious" that this is AI
  (so the EU exception does not apply), and it edges toward the AUP's ban on making people think they deal with a
  human, and toward Maine/FTC deception.
- **"Automated assistant" alone is weaker than "AI".** The AUP wording is "interacting with AI rather than a human";
  use the word AI in the disclosure itself. Naming Claude/Anthropic is not required by the AUP, but Apple 5.1.2(i)
  requires disclosing that data goes to "third-party AI", and the privacy policy should name Anthropic.
- **Minimal compliant disclosure (suggested):**
  1. Appeal screen, above the submit button, every time (not in a footer): "Appeals are answered by an AI assistant,
     not a human judge. It can be wrong; check the cited rules. Not an official ruling."
  2. First appeal only, explicit consent sheet (Apple 5.1.2(i), GDPR): "Your appeal text is sent to Anthropic (Claude),
     a third-party AI service, to generate the answer. [Privacy policy] [Allow] [Cancel]."
  3. Answer header: "AI review" tag (small but visible) plus "Not an official ruling" and cited rule links. This also
     covers Anthropic's "factual assertions ... should not be relied upon".
  4. Machine-readable marker for EU 50(2): include an "ai_generated: true" flag in stored/shared answers and in any
     share/export (text watermarking of short text is not practical; metadata is the usual route; verify against the
     Commission guidelines).
  5. Store listing and About screen: one line that appeals use AI (Claude). Helps App Review and avoids complaints.

### Open questions

- Read Article 50 and the Commission guidelines C/2026/6005 directly (blocked) to confirm 50(2) scope and the
  machine-readable requirement for short text.
- Read Anthropic's Supported Regions page before launching in each country.
- Lawyer check if appeals are ever sold (BOT Act / Maine angle with a paid flow).

---

## Recommendations

1. **Keep appeals free for everyone** with a fair-use limit (e.g. N per day, same for all); do **not** sell appeal
   credits. If funding is short, lower the limit or use a shared community pool funded by donations.
2. **Donations as consumable IAP tips** on iOS and Android (three one-time tiers, ~$2.99/$4.99/$9.99), unlocking
   nothing except an optional cosmetic badge/icon. Ko-fi/Patreon only on the website (and US iOS storefront if wanted).
3. **One quiet Settings entry + at most two contextual asks ever**, after a helpful outcome, never mid-dispute, neutral
   "Not now", no guilt wording. Show a simple, true monthly cost line.
4. **Button "Appeal the ruling" is fine; disclose AI on the appeal screen** (every time, above submit), get explicit
   third-party-AI consent on first use, tag answers "AI review · not an official ruling", mark outputs as AI in
   metadata, name Anthropic in the privacy policy.
5. Keep every card reference in appeal answers linked to the free card page; never make an appeal the only way to see
   Scryfall data.
6. Before any paid feature: write to Wizards and Scryfall; get a lawyer's view (see risk table).

## Risk table

| Risk | Severity | Mitigation |
|---|---|---|
| Selling appeal credits read as paywalled Fan Content (FCP "can't require payments ... to access your Fan Content") | High | Don't sell; free fair-use limit; shared pool funded by donations; or written approval from Wizards |
| "Supporter gets more appeals" treated the same as selling appeals (FCP; Apple 3.2.1(vii) requires IAP) | Med–High | Cosmetic-only thank-yous |
| Scryfall data inside a paid appeal = paywalled Scryfall data | Med (High if credits sold) | Keep appeals free; link card refs to free card pages; cite rather than reproduce |
| AI not disclosed (Anthropic AUP; EU AI Act 50(1) from 2 Aug 2026; Maine; FTC deception; Apple 5.1.2(i)) | High if hidden; Low with the disclosures above | Visible notice on appeal screen + consent + answer tag + metadata marker |
| "Appeal" implies human Head Judge review | Med | "AI assistant, not a human judge" text on the screen and answer |
| External donation links in store apps outside US (Apple 3.1.1(a); Play billing) | Med (rejection) | IAP tips in-app; external links only on web/US storefront |
| Purchased credits expiring or lost on reinstall (Apple 3.1.1) | Med (if credits sold) | Non-expiring paid credits, server ledger |
| Nagging/confirmshaming donation prompts (FTC dark-pattern guidance; user backlash) | Low–Med | Max two contextual asks, dismissible, neutral wording |
| Donations too low to cover LLM costs | Med (business) | Budget at 0.1–2% donor rate, ~$5–10 average; cap appeal volume to the funded pool |
| Anthropic resale clause if appeals become a thin paid wrapper over Claude | Low | Keep appeals a feature of the app, not raw model access |
