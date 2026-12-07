Hand-written research notes (not generated). Not legal advice. Researched 2026-12-07.

# Judge! app: legal, licensing and app-store constraints

Briefing for the owner on the planned phone app "Judge!" (unofficial MTG rules and judge assistant; free offline
rules lookup and rule-based proposed rulings; paid "Pro" subscription for AI explanations; later, user accounts that
store logged rulings). Nothing here is legal advice. The owner decides, ideally with a lawyer for items marked High.

## How to read this file

- **Primary (read)**: the page or file was opened directly on 2026-12-07 and the quote is from it.
- **Primary (local)**: quoted from the official PDFs in this repo's `sources/` folder.
- **Search snippet**: the wording comes from a web search result summary, not from the page itself. Treat it as a
  lead to re-check, not as a verified quote.
- **Secondary**: a third party quoting or describing the source.
- **Memory**: background from general knowledge, not checked today. Verify before relying on it.

**Access limits on this research session.** The session network blocked these hosts, so their pages could not be
read directly: `company.wizards.com` (Fan Content Policy), `scryfall.com` (API docs), `patents.google.com`,
`ppubs.uspto.gov` and `image-ppubs.uspto.gov` (patent claims), `support.google.com` (Play policies),
`docs.expo.dev`, `ftc.gov`, `federalregister.gov`, `govinfo.gov`, `eur-lex.europa.eu`, `web.archive.org`.
To finish the open items, re-run with those hosts allowed, or read them in a normal browser.
Reachable and read directly: `developer.apple.com`, `apps.apple.com`, `developer.android.com`,
`www.anthropic.com`, `support.claude.com`, `api.scryfall.com`, and the local `sources/*.pdf`.

---

## 1. Wizards of the Coast Fan Content Policy (FCP)

### What the source says

Official page: https://company.wizards.com/en/legal/fancontentpolicy (blocked; **not read directly**). The quotes
below are from a third party quoting the policy (GitHub issue
https://github.com/AceVik/baylee/issues/270, read 2026-12-07, **secondary**), cross-checked against search snippets.

- Free access: "Your Fan Content must be free for others (including Wizards) to view, access, share, and use without
  paying you anything" (secondary).
- Paywalls and subscriptions: "You can't require payments, surveys, downloads, subscriptions, or email registration
  to access your Fan Content" (secondary).
- Selling: "You can't sell or license your Fan Content to any third parties for any type of compensation" (secondary).
- Unofficial: "Make it clear that your Fan Content is not endorsed or sponsored by Wizards—i.e., unofficial"
  (secondary).
- Required notice (excerpt): "[Title of your Fan Content] is unofficial Fan Content permitted under the Fan Content
  Policy." (secondary). Search snippets give the rest of the standard notice as: "Not approved/endorsed by Wizards.
  Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC." (**search
  snippet**; check exact wording on the live page and copy it exactly).
- Revocation: "We have the right to stop or restrict your use of Wizards' IP at any time" (excerpt, secondary).
- Ads, sponsorships, donations (**search snippets** of the official page and FAQ): fans may offset costs through
  sponsorships, ad revenue and donations "so long as it doesn't interfere with the Community's access to your Fan
  Content"; FAQ: "My Fan Content is free to access, but may I take donations or derive ad revenue? A: Yep!".
- Logos and trademarks (**search snippet** of the official FAQ): "You may not incorporate any Wizards of the Coast
  logos and trademarks in your Fan Content without our prior, written consent." Snippets also report that the policy
  excludes Wizards "patents, game mechanics ..., logos, or trademarks" without prior written permission (secondary).
- Precedence (**search snippet**): "If there's a conflict between anything in this Policy and the Wizards Terms, the
  Wizards Terms win."
- Apps and software: **no FCP text found that addresses apps specifically.** An older D&D Fan Site Kit (a different,
  older Wizards document) is reported to say it does not allow you to "publish, distribute or sell your own
  free-to-use games, modules or applications" (secondary, https://dnd.wizards.com/resources/fan-site-kit; may be
  outdated). Card images and art: no app-specific FCP text found; Scryfall's image rules (section 3) apply on top.
- Wizards statements on paid apps: none found.
- Licensing route: no developer or licensing program for third-party commercial apps was found. The Wizards
  Creator Program / Magic Creator Program (2018 Arena pilot; 2020 revamp with StreamElements) is for streamers and
  content creators, not software licensing
  (https://magic.wizards.com/en/news/announcements/announcing-magic-gathering-creator-program-2020-01-23, search
  snippet). Commercial digital Magic products exist only under direct licences (for example Daybreak Games and
  Magic Online, 2021; search snippet).

Precedent (store listings, read 2026-12-07):
- **MTG Guide** (Michael Wybrow), https://apps.apple.com/us/app/mtg-guide/id378754271: free with IAP "Premium
  Monthly: $0.99", "Premium Yearly: $6.99"; Premium gates card images and database updates. Disclaimer: "This app is
  not produced or endorsed by Wizards of the Coast, Inc." Age rating 9+.
- **MagicJudge** (seller Ambicon ApS), https://apps.apple.com/us/app/magicjudge/id6738770397: "AI-powered assistant";
  "Pro Plan" IAPs ($7.99, $14.99 yearly, $29.99). **No Wizards disclaimer on the store page.** Privacy label lists
  data used to track (Purchases, Identifiers). Age rating 9+.
- **TopDecked** (commercial MTG app with subscription) states its unofficial portions are "unofficial Fan Content
  permitted under the Wizards of the Coast Fan Content Policy" (search snippet, https://www.topdecked.com/).

Enforcement examples (search snippets, dates unverified): Delver Lens was removed from Google Play US after a
Wizards claim; the developer said he had kept "Magic: The Gathering" in the app name and renamed it
(https://epicstream.com/article/delver-lens-for-magic-the-gathering-not-available-in-the-google-us-playstore-due-to-copyright-claim).
Card Conjurer (card maker) closed after a Wizards cease-and-desist (reported as November 2022,
https://techraptor.net/tabletop/news/wizards-cds-card-conjurer-causing-closure).

### What it means for Judge!

- The FCP is a free-content permission. A subscription that gates **any** Wizards-derived content (rules text, card
  data, rulings derived from them) is outside it. Whether gating only an "AI explanation" feature counts is
  **uncertain**: the explanations quote and paraphrase Wizards' rules, so Wizards could see them as Fan Content behind
  a paywall. The FCP does not clearly bless "free content plus paid extra feature".
- Market practice is looser than the text: MTG Guide, MagicJudge and TopDecked all charge. That shows Wizards
  tolerates such apps today, not that they are permitted. Wizards can revoke at any time.
- Safer patterns, in order: (a) keep every rules/card feature free and make Pro pay for things that are not
  Wizards content (sync, history, extra storage, no-ads), with AI explanations also free or metered; (b) ask Wizards
  for written permission; (c) accept the tolerated-but-unlicensed risk with a clean exit plan.
- Do not put "Magic: The Gathering", "MTG", "Magic" or Wizards logos in the app name or icon. "Judge!" is good.
  Descriptive use in the description ("a rules helper for Magic: The Gathering players") plus the FCP notice is the
  common pattern. The Delver Lens case shows a name with the trademark is the first thing that gets an app pulled.
- Show the FCP notice in the app (About screen) and in the store description.

### Open questions / who to ask

- Read the live FCP and FAQ (company.wizards.com) and copy the exact notice text.
- Ask Wizards (legal or licensing contact) in writing whether a paid AI-explanation tier is acceptable. A "no" is
  useful information before launch.
- IP lawyer: whether rule-based "proposed rulings" and AI explanations are Fan Content or independent works.

---

## 2. Copyright and licence of the rules documents (CR, MTR, IPG, JAR)

### What the source says (primary, local PDFs in `sources/`)

- CR (effective November 6, 2026), last page: "Published by Wizards of the Coast LLC, PO Box 707, Renton, WA
  98057-0707, USA. Wizards of the Coast, Magic: The Gathering, Magic, their respective logos, ... are trademarks of
  Wizards of the Coast LLC in the USA and other countries. ©2026 Wizards. U.S. Pat. No. RE 37,957." It also carries
  third-party notices (Games Workshop, Middle-earth Enterprises, BBC, Square Enix ...).
- CR introduction: "Changes may have been made to this document since its publication. You can download the most
  recent version from the Magic rules website at Magic.Wizards.com/Rules."
- MTR (effective February 27, 2026): "All trademarks are property of Wizards of the Coast LLC in the U.S.A. and other
  countries. ©2026 Wizards." plus third-party notices (Viacom, Marvel, Square Enix, Ubisoft).
- IPG and JAR (both September 23, 2024): "All trademarks are property of Wizards of the Coast LLC in the U.S.A. and
  other countries. ©2024 Wizards."
- None of the four PDFs contains a licence, a usage term, or a permission to reproduce. The MTR and JAR point to
  https://wpn.wizards.com/en/rules-documents for the latest versions.
- No Wizards statement permitting reproduction was found in searches (magicjudges.org judge-apps blog read: nothing
  on reproduction). The judge program is no longer run by Wizards (2019 sunset, per the JudgeApps blog).

Precedent: MTG Guide states it includes the full CR, MTR and IPG text and charges for Premium (database updates and
images are Premium; it is unclear whether rules text itself is gated). JudgeOrbit (Android) bundles CR, IPG, JAR and
MTR offline (magicjudges.org forum post, search snippet; Play store page could not be read beyond its title).

### What it means for Judge!

- The documents are copyrighted ("©2026 Wizards") with **no licence**. Reproducing them verbatim in an app relies on
  the FCP (free access) and Wizards' long-standing tolerance. That fits the free tier. Putting any rules text behind
  the paywall would remove the FCP cover.
- The third-party notices in the CR (Games Workshop, Middle-earth, etc.) are a reminder that some glossary/card
  names are owned by others; quoting the rules as a whole is the normal practice, but do not use those names in
  marketing.
- Keep the copyright footer and a "latest version at magic.wizards.com/rules / wpn.wizards.com/en/rules-documents"
  link in the app. Keep the version date visible (this repo already does).

### Open questions / who to ask

- Ask Wizards whether a free app may bundle the PDFs' text (likely yes under FCP) and whether a paid tier changes
  that.
- Ask the MTG Guide developer (long-running paid app) how they handled it, if willing.

---

## 3. Scryfall API terms and guidelines

### What the source says

Official docs (https://scryfall.com/docs/api and https://scryfall.com/docs/api/rate-limits) were **blocked**. Quotes
marked secondary come from the GitHub issue above, which quotes the docs; others are search snippets.

- Paywall: "You may not “paywall” access to Scryfall data." (secondary). "You may not require anyone to make
  payments, take surveys, agree to subscriptions, rate your content ..." (excerpt, secondary). Search snippets add
  that account systems must let end users reach card data anonymously or with free accounts.
- Endorsement: "You may not use Scryfall logos or use the Scryfall name in a way that implies Scryfall has endorsed
  you ..." (excerpt, secondary).
- Value-add: "You may not simply repackage, republish, or proxy Scryfall data." (secondary). "You may not use
  Scryfall data to create new games ..." (excerpt, secondary).
- Images: "Do not cover, crop, or clip off the copyright or artist name on card images." and "Do not add your own
  watermarks, stamps, or logos to card images." (secondary). Search snippets add: do not distort, skew, stretch,
  blur, sharpen, desaturate or colour-shift images; if you use `art_crop`, show the artist name and copyright
  elsewhere in the same interface.
- Governing policy (search snippet): Scryfall says use of its data and images is governed by the Wizards Fan Content
  Policy.
- Headers: "Your User-Agent header must be accurate to your usage context." (secondary). **Verified live today**:
  a request to api.scryfall.com without headers returned HTTP 400 with "HTTP requests to api.scryfall.com must
  contain a User-Agent and Accept header. More info: https://scryfall.com/docs/api" (primary). Search snippet: generic
  library User-Agents are not permitted; use an app name and version, e.g. `MtgExampleApp/1.1`; acceptable Accept
  values include `application/json;q=0.9,*/*;q=0.8`.
- Rate limits (search snippet of the official rate-limits page): `/cards/search`, `/cards/named`, `/cards/random`,
  `/cards/collection` at 2 requests/second; other methods 10/second; excess gets HTTP 429 and possibly a temporary or
  permanent IP ban. Image hosts (`*.scryfall.io`) are not rate limited.
- Caching: a third-party guide says cache for at least 24 hours (search snippet, **unverified**). The official
  caching sentence was not seen.
- Bulk data (primary, `https://api.scryfall.com/bulk-data`, read 2026-12-07): files `oracle_cards`,
  `unique_artwork`, `default_cards`, `all_cards`, `rulings`, `art_tags`, `oracle_tags`; all had `updated_at`
  2026-12-06 ~22:00 UTC (roughly daily). API responses carry `cache-control: public, max-age=172800` (48 hours).

### What it means for Judge!

- **Scryfall data must never be behind the Pro paywall**, including card text, legality and images, and including
  card data used inside a Pro AI explanation if that is the only way to see it. Keep card lookups free and usable
  without an account.
- Bundling bulk data in the app for offline use is the intended route for whole-database needs, but "do not simply
  repackage or republish" means the app must add value (it does: rulings, rules cross-links). Read the exact bulk
  data and caching wording before shipping a bundled snapshot.
- Images: show full card images unaltered; if cropping art, show artist and copyright nearby. Do not overlay the
  app logo on cards.
- Send `User-Agent: Judge/<version>` and `Accept: application/json` from the app, and throttle to the limits. If the
  app calls Scryfall from every phone, the per-IP limits apply per user; prefer bundled data plus occasional deltas.
- Do not use the Scryfall name or logo in a way that implies endorsement; a plain "Card data from Scryfall" credit is
  the common pattern (exact attribution wording not verified).

### Open questions / who to ask

- Re-read https://scryfall.com/docs/api ("Use of Scryfall Data and Images"), the rate-limits page and the bulk data
  page; record exact wording here.
- Scryfall support: is a free app with a paid AI tier acceptable if all Scryfall data stays free?

---

## 4. Wizards patent application US20260045140A1

### What the source says

- **Blocked**: Google Patents, USPTO Patent Public Search and the USPTO image server could not be reached from this
  session, so **claim text was not read**. Nothing below is quoted from the claims.
- Search snippets of the Google Patents page (not verified): title "Virtual artificial intelligence-based gameplay
  assistant"; application US 19/294,031 filed 2025-08-07; claims priority to a 2024 provisional (an earlier snippet
  named provisional 63/680,599 of 2024-08-07); published 2026-02-12; Wizards of the Coast is the assignee
  (futureofgaming.com report). Status: pending application (no grant found). An earlier Draftsim article gave a
  filing date of 2025-10-07; the 2025-08-07 date with the application number is more specific and probably right.
- Search snippets describe **20 claims with three independent claims**: "a computer-implemented method for
  adjudicating rules during gameplay of a card game using artificial intelligence (AI)", "a computer-implemented
  method for generating gameplay advice", and "a game application for providing virtual gameplay assistance". Their
  full wording is unknown.
- Described behaviour (description, via snippets): determine "a confidence score for adjudicating the query based on
  gameplay rules and card data" and, if it is below a threshold, request clarification; candidate outcomes each with
  a confidence score; a "digital representation of the current game state"; a retrieval approach fetching
  information "from a pre-compiled database of game rules and card texts".

### What it means for Judge! (lay comparison, not legal advice)

- Only the claims define the scope, and they were not read, so this is a rough comparison of themes only.
- Overlaps in theme: answering rules queries about a card game; retrieval from a database of rules and card texts;
  the Pro tier uses an AI model to explain a ruling grounded in retrieved rules.
- Differences that may matter: the free tier uses no AI (keyword/alias retrieval and curated templates); Judge! does
  not keep a digital game state; it does not (as described) compute a confidence score to choose between ruling and
  asking for clarification. If the independent claims require AI adjudication **and** confidence-threshold
  clarification **and/or** game-state tracking, the free tier is likely further away than the Pro tier.
- Design caution: avoid adding "confidence score, then ask a follow-up question if low" logic to the Pro AI flow
  until the claims have been read, since that matches the described invention closely.
- A published application is not enforceable as a patent until granted (provisional rights can exist if the issued
  claims are substantially identical to the published ones and the infringer had actual notice). Claims often narrow
  during examination.

### Open questions / who to ask

- Read claim 1 and the other independent claims at https://ppubs.uspto.gov (search "20260045140") or Google Patents;
  check status and any office actions in Patent Center for application 19/294,031.
- Patent attorney: freedom-to-operate opinion before a paid public launch, especially for the Pro tier.

---

## 5. Minors and age

### What the source says

**Anthropic** (primary, read 2026-12-07):
- Usage Policy, https://www.anthropic.com/legal/aup (page shows effective Nov 12, 2026): "We define a minor or child
  to be any individual under the age of 18 years old, regardless of jurisdiction." "Any specific age eligibility
  requirements for use of our products will be set out in our Terms of Service." Products serving minors, including
  "organizations providing minors with the ability to directly interact with products that incorporate our API(s)",
  "must comply with the additional guidelines outlined in our Support article and all applicable laws."
- Same page, high-risk use cases: "we require that a qualified person remain accountable for what is delivered or
  decided" and that the affected person "must be clearly told that AI was used to produce it" (applies to legal,
  health, financial and similar advice; MTG rulings are probably not in scope, but the AI-disclosure habit is cheap).
- Support article "Responsible Use of Anthropic's Models: Guidelines for Organizations Serving Minors"
  (https://support.claude.com/en/articles/9307344, dated March 16, 2026; summarised by the fetch tool, short
  quotes only): suggested measures include age verification, content moderation and filtering, monitoring and
  reporting, and education; "these technical measures are not infallible"; organisations must comply with child
  safety and privacy laws such as COPPA and state that publicly; must tell users they are talking to an AI; Anthropic
  audits and may suspend for non-compliance.
- Commercial Terms, https://www.anthropic.com/legal/commercial-terms (effective Jun 17, 2025): permits use "to power
  products and services Customer makes available to its own customers and end users"; "Customer acknowledges, and
  must notify its Users, that factual assertions in Outputs should not be relied upon"; customer may not "resell the
  Services except as expressly approved by Anthropic". No minors clause.

**COPPA (US, under 13)** (search snippets of law-firm summaries; ftc.gov and the Federal Register were blocked):
- Amended COPPA Rule published April 22, 2025, effective June 23, 2025; most entities must comply by April 22, 2026.
- The Rule applies to services directed to children and to general-audience services with **actual knowledge** they
  collect personal information from under-13s.
- The amendments changed verifiable parental consent rules; law-firm summaries report a separate consent for
  disclosing children's data to third parties (details **not verified** today).

**GDPR (EU) Article 8** (search snippets): for information-society services offered directly to a child on the basis
of consent, processing is lawful only if the child is at least 16, otherwise parental consent is needed; member states
may lower the age, "not below 13 years". Country ages from memory (verify): 13 in e.g. Belgium, Denmark, Sweden (and
UK GDPR 13); 14 in Spain, Italy, Austria; 15 in France, Czechia; 16 in Germany, Ireland, Netherlands.

**Apple** (primary, App Review Guidelines https://developer.apple.com/app-store/review/guidelines/ and developer
news):
- 5.1.1(v): "If your app supports account creation, you must also offer account deletion within the app."
- 5.1.2(i): "You must clearly disclose where personal data will be shared with third parties, including with
  third-party AI, and obtain explicit permission before doing so."
- 5.1.4(a): review requirements for COPPA and GDPR; "Apps may ask for birthdate and parental contact information
  only for the purpose of complying with these statutes".
- 1.3 Kids Category: no links out or purchasing "unless reserved for a designated area behind a parental gate"; no
  third-party analytics or advertising.
- Age ratings (news, July 24, 2025, https://developer.apple.com/news/?id=ks775ehf): "The updated age rating system
  adds 13+, 16+, and 18+ to the existing 4+ and 9+ ratings." Developers had to answer the new questions "by January
  31, 2026"; "you can set a higher age rating" if your policy requires an older minimum age.
- Texas (news, November 4, 2025, https://developer.apple.com/news/?id=2ezb6jhj): "developers may need to adopt new
  capabilities to receive age category information, trigger consent for a significant change, and learn when a
  parent or guardian revokes their approval"; "Texas state law considers a change in the age rating of an app to be
  a significant change". Search snippets: similar Utah (May 6, 2026) and Louisiana (July 1, 2026) regimes via the
  Declared Age Range API.
- Privacy "nutrition" labels in App Store Connect are required (memory; competitor pages show them).

**Google Play** (search snippets; support.google.com blocked):
- Account deletion: apps that allow account creation must let users request deletion in-app **and** via a web link,
  delete the associated data, and declare it in the Data safety form.
- Families: "If your app is for children, you must comply with the Google Play Families policy". All apps declare a
  target audience; choosing under-13 brings the Families rules (memory).
- Google offers an age-signals API for the US state laws (memory; verify).

### What it means for Judge!

- Free tier with no accounts and no network calls collects almost nothing; COPPA/GDPR exposure is mainly from
  (a) accounts, (b) sending user-typed text to an AI provider, (c) analytics.
- Simplest route: target 13+ (or 16+ in Europe, or simply 18+ for the Pro/AI tier and accounts), do not direct the app
  to children, and avoid "actual knowledge" of under-13 users (do not ask for age in a way that collects it, but act
  if a user says they are a child). Set the store age rating to match.
- Before Pro launches: an in-app disclosure and explicit consent that queries go to a third-party AI (Apple 5.1.2(i)),
  "you are talking to an AI" notice and "outputs may be wrong" notice (Anthropic terms), a privacy policy, store
  privacy labels / Data safety form.
- Before accounts launch: in-app account deletion (Apple) plus a web deletion link (Google), deleting stored rulings.
- US state app-store age laws (Texas, Utah, Louisiana) put obligations on developers too; check whether a 13+/17+
  app without accounts needs anything beyond correct age ratings.

### Open questions / who to ask

- Privacy lawyer: minimum age per region for Pro and accounts; whether AI queries need parental consent for 13–15
  year olds in some EU countries.
- Confirm current COPPA third-party disclosure consent rule in the Federal Register text (16 CFR 312).
- Check Google's Families and account-deletion pages directly.

---

## 6. App store rules on third-party IP

### What the source says

**Apple** (primary, https://developer.apple.com/app-store/review/guidelines/, read 2026-12-07; the page shows no
last-updated date):
- 5.2: "Make sure your app only includes content that you created or that you have a license to use. Your app may be
  removed if you've stepped over the line and used content without permission."
- 5.2.1: "Don't use protected third-party material such as trademarks, copyrighted works, or patented ideas in your
  app without permission, and don't include misleading, false, or copycat representations, names, or metadata in
  your app bundle or developer name. Apps should be submitted by the person or legal entity that owns or has
  licensed the intellectual property and other relevant rights."
- 5.2.2: "If your app uses, accesses, monetizes access to, or displays content from a third-party service, ensure
  that you are specifically permitted to do so under the service's terms of use. Authorization must be provided upon
  request."
- 4.1(c): "You cannot use another developer's icon, brand, or product name in your app's icon or name, without
  approval from the developer."
- 3.1.1: unlocking features or subscriptions "you must use in-app purchase"; 3.1.2(a): auto-renewing subscriptions
  must "provide ongoing value" and last at least seven days.

**Google Play** (search snippets of the IP policy and Advance Notice pages; not read directly):
- "Obtain written documentation or a license for any third-party intellectual property you use. Contact the Google
  Play team in advance with notice and documentation if your app uses a third party's intellectual property."
- Copyright examples include "fan art" indistinguishable from the original; trademark infringement is use "likely to
  cause confusion as to the source". A Google-hosted guide reportedly says labelling an app "unofficial" does not cure
  use of copyrighted content without permission.
- Play Console asks whether "all Proof of Permission" has been uploaded, via the Advance Notice form.
- Developers "may be required to provide evidence of their rights to use copyrighted content."

Known actions: Delver Lens removed from Google Play US after a Wizards claim (see section 1). No reported App Store
rejection of an MTG fan app was found.

### What it means for Judge!

- Both stores formally expect permission for third-party IP; neither asks routinely, but either can ask, and a
  Wizards complaint is enough to remove the app. Apple's 5.2.2 "monetizes access to ... content from a third-party
  service" plus "Authorization must be provided upon request" directly touches a paid app that shows Scryfall and
  Wizards content. The FCP and Scryfall terms are the only "authorization" Judge! has, and both forbid paywalls.
- A reviewer who sees "Pro" next to Wizards rules text may question it. A clear free/paid split (no Wizards or
  Scryfall content behind Pro) is the best answer to give if asked.
- Name, icon, keywords: no "Magic", "MTG", Wizards logos or mana symbols in the icon or app name. Descriptive use in
  the description only.
- On Google Play there is no Advance Notice document to upload unless Wizards grants written permission; that is a
  standing risk.

### Open questions / who to ask

- Read the current Google Play IP policy and Advance Notice page directly.
- Whether to seek written permission from Wizards before submitting (also answers sections 1 and 2).

---

## 7. Testing before paying for developer accounts

### What the source says

**Apple** (primary, read 2026-12-07):
- Price (https://developer.apple.com/programs/): Apple Developer Program "$99 annual membership" (Enterprise $299/year).
- Free account (https://developer.apple.com/support/compare-memberships/): "To install and test your apps on a
  personal device, you'll need to sign in to your Apple Account in Xcode. If your account is not associated with a
  developer program membership, Xcode will indicate it's a Personal Team." "You can register up to 10 App IDs, which
  expire after 7 days." "You can register up to 3 devices, which expire after 7 days." "You can install up to 3 apps
  per device. Provisioning profiles that enable apps to be installed on a device will expire 7 days from issuance."
- TestFlight (https://developer.apple.com/testflight/ and the programs page): listed as a membership benefit; up to
  100 internal testers and "up to 10,000 external testers"; external testing needs a first build "approved by App
  Review for TestFlight". So TestFlight needs the paid program.
- Ad hoc distribution (EAS internal distribution for iOS) needs a paid account and is limited to 100 registered
  devices per type per year (search snippets of Expo docs).

**Google / Android** (primary unless marked):
- Play registration fee: $25 one-time; confirmed indirectly by Google's developer-verification FAQ ("similar to
  Play's $25 registration fee", https://developer.android.com/developer-verification/guides/faq.md.txt). Internal,
  closed and open testing tracks are Play Console features, so they need the account (memory).
- New personal accounts (search snippet of Google's help page 14151465): accounts created after November 13, 2023
  must run a closed test with "at least 12 testers ... opted in ... continuously for the preceding 14 days" before
  applying for production access. Organisation accounts reportedly exempt (secondary).
- Sideloading and the new Android developer verification (primary, https://developer.android.com/developer-verification
  and FAQ, read 2026-12-07): enforcement started September 30, 2026 only for apps from "participating stores" in
  Brazil, Indonesia, Singapore and Thailand; global rollout "in 2027". "If you distribute your app through other
  stores, or if users sideload your app directly, these new verification requirements won't apply to your app yet."
  "As a developer, you are free to install apps without verification with ADB." A free **limited distribution
  account** lets students and hobbyists "share apps with up to 50 specific devices for testing and personal use at
  no cost and without ID verification". A full Android Developer Console account costs $25.

**Expo / PWA** (search snippets; docs.expo.dev blocked):
- Expo Go is "a pre-built native app ... it can't be changed after you install it"; only the native packages
  included in the Expo SDK work; custom native code or app name/icon changes need a development build. Testers must
  install Expo Go, and the project must match the Expo Go SDK version (memory). In-app purchases cannot be tested in
  Expo Go (memory).
- EAS Build can produce an Android APK with a "preview"/internal profile that installs without Play. EAS free-plan
  build quotas were not verified (memory: a limited number of builds per month on the free plan).
- PWA: installable from the browser with no store account; on iOS, installation is via Safari "Add to Home Screen"
  (memory). It would not use App Store/Play billing.

### What it means for Judge!

Zero-cost testing path, in order:
1. **Web/PWA build** for anyone (including iPhone users) to try the free tier; no accounts, no fees.
2. **Expo Go** for quick device testing on your own and friends' phones, as long as only Expo SDK modules are used
   (no IAP, no custom native modules).
3. **Android APK** via EAS (or local build) shared to testers; installs today via sideloading. From 2027 verification
   rolls out globally: plan on a free limited-distribution account (up to 50 devices) or the $25 account.
4. **iOS on your own devices only** with a free Personal Team in Xcode: 3 devices, re-sign every 7 days. Not usable
   for outside testers.
Pay when needed: Apple $99/year to use TestFlight or ship; Google $25 once, then budget about three weeks for the
12-tester, 14-day closed test before production. Subscriptions (Pro) can only be tested end-to-end with paid accounts
(store sandbox).

### Open questions / who to ask

- Check Expo's current free-plan EAS quotas and Expo Go SDK policy on docs.expo.dev.
- Consider registering Google Play as an organisation (needs D-U-N-S, free but up to ~28-30 days) to skip the
  12-tester rule, if a company is formed.

---

## Risk summary

| Risk | Severity | Mitigation |
|---|---|---|
| Paid Pro tier read by Wizards as charging for Fan Content (FCP requires free access) | High | Keep all rules and card content free; make Pro pay only for non-Wizards extras, or get written permission from Wizards before launch |
| Scryfall terms breach (paywalled card data, altered images, missing headers) | High | Never gate card data or images; show images unaltered with artist/copyright; send User-Agent and Accept; bundle bulk data, throttle |
| Wizards complaint gets the app removed from a store (Delver Lens precedent) | Med | No "Magic"/"MTG" or logos in name/icon; FCP notice in app and listing; respond quickly to any Wizards request |
| Store review asks for proof of rights (Apple 5.2.2, Play Advance Notice) | Med | Clear free/paid split; keep a short written rationale citing FCP and Scryfall terms; seek Wizards permission |
| Wizards patent application US20260045140A1 covers AI rules adjudication | Med (unknown until claims read) | Read the claims; avoid confidence-score/clarification and game-state features in Pro until reviewed; patent attorney FTO before paid launch |
| Rules documents copyrighted with no licence | Med | Rely on FCP only for free content; keep copyright footers and official links; ask Wizards |
| Minors: COPPA/GDPR consent for accounts and AI queries | Med | 13+ (or 16+ EU / 18+ for Pro and accounts) target audience; no child-directed design; consent screen for AI; privacy policy |
| Store privacy and account rules (AI data-sharing consent, account deletion, labels, age ratings, US state age laws) | Med | Implement 5.1.2(i) consent, in-app plus web deletion, accurate labels and Data safety form, current age rating answers |
| Anthropic terms (AI disclosure, outputs not relied on, minors guidance) | Low | "AI-generated, may be wrong, check the cited rule" notice on every Pro answer; follow the minors guidance if under-18s can use Pro |
| Testing costs and delays (Apple $99/yr, Google $25 + 14-day closed test, 2027 Android verification) | Low | PWA + Expo Go + APK first; pay only when ready for TestFlight or the Play closed test |
