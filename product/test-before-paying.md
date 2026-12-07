# Test with real users before paying for developer accounts

Hand-written product documentation (not generated; safe to edit). **Status: proposal, 2026-12-07.**
Store facts (fees, tester rules) are summarized here and sourced in
[../reference/legal-and-store-research.md](../reference/legal-and-store-research.md); re-check them before acting.

## What we need to learn, in order

| # | Question | Evidence that answers it | Needs a store account? |
|---|---|---|---|
| 1 | Does a free-text description reach the right ruling without AI? | ≥ 100 real descriptions, labelled; the PoC's kill criterion ([../poc/quick-ruling/README.md](../poc/quick-ruling/README.md)) | No |
| 2 | Do store judges and players use it at a real table, and trust it? | 5 to 10 people over 2 to 3 events; task success, time to answer, "would you show this to a player?" | No |
| 3 | Is anyone willing to pay, and for what? | Fake-door or pre-order interest on the Pro sheet; interviews | No |
| 4 | Is charging allowed at all (Wizards Fan Content Policy, Scryfall)? | The legal research and, if needed, advice | No |
| 5 | Does the store version behave (keyboard, speech, offline, purchases)? | Device testing of a native build | Yes, only at this step |

Steps 1 to 4 decide whether the app is worth building and can be monetized. None of them needs an Apple or Google account.

## Stage A: free web test (recommended first, ~1 to 2 weeks of build)

Build the **Quick mode as an installable web app (PWA)** on the real rules engine (`packages/rules-core`, the PoC pipeline),
hosted free (GitHub Pages, Cloudflare Pages or Netlify). Testers open a link and "Add to Home Screen" on iPhone or Android.

- **What it includes:** Describe → "Which of these happened?" → the call with verbatim rules; Rulings lookup and common
  questions; format and REL settings; offline after the first load (service worker).
- **What it leaves out:** accounts, payments, AI. The call log is optional (browser storage can be cleared, so say so).
- **What it collects (opt-in, shown on first launch):** the description text, which situation the tester picked, whether
  they accepted the call, and a 1-tap "was this right?". No names, no account, no tracking across sites.
  Store it in a simple hosted table (e.g. a free-tier Supabase or Cloudflare D1 project). This is the real-player test set
  for question 1.
- **Who:** 5 to 10 store judges and regulars from 2 or 3 local stores, plus judges from the online judge community if they agree.
- **Cost:** domain optional (~$10/year); hosting and database free tiers.
- **Voice:** the browser's speech recognition is uneven on iPhones; test typing first and treat voice as a later native feature.

The PWA is not the product; it is the instrument. It can reuse the production rules engine because that part is real.

## Stage B: native feel without store accounts (only if Stage A passes)

| Option | Cost | Limits |
|---|---|---|
| **Expo Go** (testers install Expo's free app and open our project link or QR code) | Free | Only libraries bundled in Expo Go; no in-app purchases; fine for UI, keyboard and offline checks |
| **Android APK** built with EAS Build (free tier) and shared as a file | Free | Android only; testers allow "install unknown apps" |
| **iPhone free provisioning** (Xcode with a personal Apple ID) | Free, needs a Mac | Your own devices only (up to 3); the build must be re-signed every 7 days |

## Stage C: pay for the store accounts (only when these are true)

1. The real-player kill criterion passed (question 1).
2. Testers used it at events and would recommend it (question 2).
3. The legal position on charging is known (question 4). If charging is not allowed, decide the business model first
   (free with donations, ads, or a licence) before paying for anything.

Then: Google Play Console ($25 once), whose new personal accounts must run a closed test with at least 12 testers for
14 days before production, so start that clock early; and the Apple Developer Program ($99 a year), which TestFlight
requires. Android sideloading of a test APK keeps working until Google's developer verification rolls out globally in 2027.

## Build order change to the build plan

This moves a **web test build** ahead of [build-plan.md](build-plan.md) Phase 1. The plan's Expo app can still produce the
web build, or Stage A can be a thin web page on rules-core: either way the rules engine (Phase 0) comes first.
