# Build plan: Judge! app (from prototype v2)

Hand-written product documentation (not generated; safe to edit).
**Status: proposal, 2026-12-07. Nothing here is built or decided until the owner signs off on the items in section 9.**
Inputs: the Claude artifact "Judge! prototype v2", [design-principles.md](design-principles.md), [design-decisions.md](design-decisions.md)
(D1 to D4), [personas.md](personas.md), the MCP server in `mcp/`, and the conventions in `../ai-building-conventions/`.

The prototype is a throwaway (`discovery-conventions.md`: "A prototype is built to be thrown away"). Its custom template
runtime, regex intent matching, and hard-coded quotes are **not** carried forward. What carries forward is the
information architecture, the answer anatomy, the copy rules, the tokens, and the offline/online split.

---

## 1. What we are building, in one paragraph

A phone app (iOS and Android first, web later) with three tabs. **Judge**: describe a situation by typing or voice and get a
*proposed* call scoped to the selected format and REL, with verbatim rule text and effective dates. **Rulings**: search,
common questions, and the call log. **Settings**: format, REL, answer mode, theme, data. Rules lookup, Quick calls,
and the call log work **offline and free**. AI judge appeals are **tabled** (2026-12-07): the engine has to get better without AI ([engine-accuracy-ideas.md](engine-accuracy-ideas.md)). **Support Judge!** takes one-off donations ([appeals-and-donations.md](appeals-and-donations.md)). Rules and card data are never paid. Accounts come later to sync the
call log, then to escalate calls to a head judge (D4). The app proposes; the judge decides.

---

## 2. Recommended tech stack

### 2.1 Summary

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript everywhere** (app, API, rules core, MCP) | The MCP server is already TS; one language lets the app, the API and the MCP share one rules engine and one set of schemas (`coding-conventions.md`: "One concept, one definition"). |
| Mobile app | **Expo (React Native), Expo Router**, dev builds via EAS | Store distribution is required (donation tips use store billing). Gives on-device speech, SQLite, share sheet, print-to-PDF, haptics. Expo Router also produces a web build later from the same code. |
| Rules engine | **`packages/rules-core`**, extracted from `mcp/src/data.ts` + `tools.ts` | Same BM25 + alias search, `get_infraction` and `check_ruling_scope` on the phone, in the API and in the MCP: one answer whether offline, in an appeal or via the MCP. Pure TS, no Node `fs` in the core (loaders injected). |
| On-device data | **expo-sqlite** for the call log, settings and card cache; the rules index as a **versioned data pack** (compact JSON, ~0.4 MB gzipped today) loaded into memory | SQLite is durable app storage (not evictable like browser storage); the call log is the user's only copy until accounts exist. Keep rules search in rules-core rather than SQLite FTS so ranking matches the MCP exactly. |
| Local state | **Zustand** (UI state) + **TanStack Query** (server data, online-only parts) | Small, typed, no boilerplate; Query handles retries/offline pause for AI, Scryfall and sync. |
| Schemas | **Zod** in `packages/contracts` | Already used by the MCP. Types derive from schemas; the same schema validates API input, LLM output and sync payloads. |
| Voice | **On-device speech recognition** (`expo-speech-recognition`, using iOS Speech / Android SpeechRecognizer with on-device mode) | Works offline where the OS supports it; audio never leaves the phone (privacy). Prototype flow kept: live transcript, edit, nothing sends automatically. |
| API (needed from Appeals onward) | **One TS service, Hono on Node**, modular monolith, in a container (Fly.io or Cloud Run) | `architecture-conventions.md` default. Hosts appeals and their per-player limits, data-pack and ban-list distribution, later sync and escalation. |
| Database (from accounts onward) | **Postgres** (managed: Neon or Supabase Postgres) with **Drizzle** migrations | Relational fit for users, calls, events, memberships; forward-only migrations as code. |
| Identity | **Delegated**: a managed OIDC provider (Clerk or Supabase Auth) with Sign in with Apple, Google, and email magic link | `product-readiness-conventions.md`: "Identity is delegated, not owned". Apple requires Sign in with Apple if other social logins are offered. |
| Payments | **Consumable in-app purchases** via StoreKit / Play Billing (`expo-iap`): donation tips ($2.99 / $4.99 / $9.99) and extra AI judge appeal packs | Tips unlock nothing. Appeal packs go to a server-side ledger after the server verifies the store receipt; purchased appeals never expire. External links (Ko-fi) only on the website. See [appeals-and-donations.md](appeals-and-donations.md). |
| AI (Appeal) | **Claude Haiku 5.5 only, server-side**: one structured-output call over evidence rules-core has already retrieved; no tool loop, no chat; output validated by Zod | Tight and cheap (≈ $0.0012 worst case per appeal). It may cite only ids it was given; key never on the device; prompt caching on the fixed prefix. Controls and limits in [appeals-and-donations.md](appeals-and-donations.md). |
| Card data | **Scryfall**: bulk "Oracle cards" file processed into a compact offline pack (name, cost, type, Oracle text, legalities); images fetched online only | Matches design-principles section 5. Card-name list (~30k names) enables offline card recognition in free text. |
| Ban lists | A scheduled job in the API (or GitHub Action) producing a signed **legality pack** with source URL and retrieval date per entry | D3: Wizards B&R page for official formats, Scryfall `banned:premodern` for Premodern. |
| Observability | **Sentry** (app + API, PII scrubbing on), structured JSON logs, per-request LLM traces (tokens, cost, latency, model, prompt version) | `observability-conventions.md`, `ai-product-conventions.md` "Observability from day one". |
| Feature flags / kill switch | Remote config served by our API (simple JSON, cached on device) | `progressive-delivery-conventions.md`: AI costs money per call, so it must be switchable off without a deploy. |
| Testing | Vitest (rules-core, API, contracts), React Native Testing Library (components), **Maestro** (native E2E), Playwright (web build, later), fast-check (property tests), an **eval harness** for AI | See section 7. |
| Tooling | npm workspaces (already npm in `mcp/`), ESLint + Prettier, `tsc --strict`, GitHub Actions, EAS Build/Submit, Renovate | Lockfiles committed; `dependency-conventions.md`. |

### 2.2 Alternatives considered (and why not)

- **PWA only (React + Vite + service worker).** Cheapest, but no App Store subscriptions on iOS, browser storage can be
  evicted (unacceptable while the call log lives only on the phone), and iOS Safari speech recognition is unreliable. Keep as
  the later **web** target via Expo Router web, not the primary app.
- **Capacitor around a web app.** Viable, but native features (speech, SQLite, IAP) are all plugins anyway, and RN gives
  better text input/keyboard behaviour, which the prototype cares about (keyboard fit, open question 4).
- **Flutter / native Swift + Kotlin.** Loses the shared TS rules engine with the MCP; two codebases for a solo owner.
- **Backend-as-a-service only (logic in Supabase edge functions + RLS).** Fine for CRUD, weak home for the AI pipeline and
  validation. If Supabase is chosen for Postgres + Auth, keep business logic in our Hono service and use RLS as defence in depth.

### 2.3 Repository layout (monorepo, this repo)

```
packages/
  rules-core/     # search, lookup, infractions, scope check, call assembly (pure TS, no I/O)
  contracts/      # Zod schemas: Call, Answer, DataPack manifest, API requests/responses, sync ops
mcp/              # thin adapter over rules-core (existing tests must stay green)
app/              # Expo app, vertical slices: judge/, rulings/, calllog/, settings/, cards/, appeal/, support/
api/              # Hono service, vertical slices: appeal/, limits/, packs/, sync/, escalation/
scripts/, curated/, index/ ...   # unchanged Python data pipeline; gains a "build app data pack" step
```

The Python pipeline stays the single source of rule text. `make build` gains a step that emits the app data pack
(rules, glossary, aliases, infractions, ipg adjustments, call templates, versions) with a content hash.

---

## 3. Architecture

```
Phone (offline-first)                               API (online)                         Outside
┌────────────────────────────┐                     ┌──────────────────────────┐
│ UI (Expo)                  │  HTTPS, JWT/anon id │ appeal/ Haiku + evidence │──▶ Claude API
│ rules-core + data pack     │────────────────────▶│ limits/ per install/user │◀── App Attest / Play Integrity
│ SQLite: calls, settings,   │                     │ packs/ rules, legality,  │◀── Wizards B&R, Scryfall
│   card cache, outbox       │                     │        cards (signed)    │
│ On-device speech           │                     │ sync/ escalation/ (later)│──▶ Postgres
└────────────────────────────┘                     └──────────────────────────┘
```

Key rules:
- **Quotes are never generated.** Every quote on screen, in exports and in AI answers is rendered from the data pack by
  rule id. The AI returns ids; the app looks up text. An id that does not resolve fails the answer (`ai-product-conventions.md`: "Ground answers in sources").
- **Every call stores a snapshot**: the data-pack version and the exact quoted text and dates used. Rules change; a logged
  call must still show what it was based on.
- **Data packs update without an app release**: the app checks the API for a newer pack, verifies its hash/signature, and
  swaps atomically. The bundled pack is the offline fallback.

---

## 4. Designing for accounts now (so sync is not a rewrite)

Accounts are deferred, but these choices cannot be retrofitted cheaply once real call logs exist (`product-readiness-conventions.md`):

| Decision | Make it now |
|---|---|
| **Stable identifiers** | Every call, event and follow-up gets a client-generated **UUIDv7** at creation. Never use auto-increment or `Date.now()` ids (the prototype does). |
| **Time** | Store UTC instants (`created_at`, `decided_at`) plus the device time zone; display local. |
| **Local schema = sync schema** | The SQLite tables mirror the future Postgres tables, with `owner_id` nullable (null = this device, not yet claimed), `updated_at`, `deleted_at` (soft delete), and a monotonically increasing local `version`. |
| **Append-mostly records** | The proposal, the follow-up turns and the rules snapshot are immutable. Only the judge's decision, penalty and notes are editable, and each edit is a recorded change (audit trail from the first write). Conflicts then reduce to last-writer-wins on three fields, with history kept. |
| **Outbox** | Writes go to an outbox table now (unused until sync), so turning sync on is "start draining the outbox", not a migration. |
| **Tenancy** | A call belongs to a **user**; it may reference an **event**; an event belongs to an **organization** (a store or a tournament). Personal use = the user's personal workspace. Decide this shape before the first Postgres table. |
| **Authorization as data** | Roles are rows (`membership(user, org, role)`; `event_staff(user, event, role: judge / head_judge / scorekeeper)`), not `if` branches. Escalation visibility (D4 priming on/off) is a property of the event, enforced server-side. |
| **Claiming local data** | On first sign-in, the user chooses to attach the device's calls to the account. Never auto-merge silently; show the count. |
| **Export as a feature** | Machine-readable JSON export (versioned schema) from day one, round-trip tested by re-import (`data-conversion-conventions.md`). Text and PDF are for people; JSON is the real export. |
| **Appeal limits before accounts** | Anonymous install id verified by App Attest / Play Integrity; at sign-in the account inherits that install's usage for the month. |

---

## 5. Gaps and things to think through

### 5.1 Product and content (biggest risks first)

1. **How Quick mode turns free text into a call, offline, without an LLM.** The prototype fakes this with three regexes.
   This is the riskiest assumption in the product. Proposal: rules-core matches the description to a **situation**
   (`index/infractions.json`, 24 today) and to cards/keywords via aliases and the card-name list; a **curated call template**
   per situation supplies the headline, consequence, steps, "what I understood" facts and the clarifying question;
   quotes come from the index by id. When the match is weak, show the 2 to 3 closest situations to choose from instead of a call.
   - Needs a new curated file (e.g. `curated/calls.json`) built into the index, validated like `ipg_adjustments.json`
     (every cited id resolves; every template passes `check_ruling_scope` at every REL), with scenarios in `tests/`.
   - **Kill criterion to set before building**: e.g. top-3 situation match on a held-out set of real descriptions
     ≥ 90 %. If Quick can't meet it, Quick becomes "find the situation" (lookup) and only an appeal proposes calls from free text.
   - **PoC result (2026-12-07):** 86% success on a blind set of 300 descriptions, 0.3% wrong direct calls; the 90% target is not met yet. See `poc/quick-ruling/README.md`.
   - Game-rules questions (CR interactions such as the Rest in Peace example) are open-ended: offline Quick can only show
     relevant rules and card text, not a reasoned call. The UI must say so instead of faking a headline.
2. **Follow-ups offline.** Free-text push-back needs understanding. Offline, only the quick-reply chips (structured
   clarifier answers) can change the call; a typed reply re-runs matching. An appeal handles free text. Decide the copy for
   "Quick can't use this; here's what it can do".
3. **"What I understood" without AI** is the template's facts plus clarifier answers, not the user's words. Is that still
   useful, or hide it in Quick mode?
4. **Only 3 of 22 common questions have full call content** in the prototype; the rest are lookups. Author and validate all
   of them (with sources from `validation/sources.json` only).
5. **Events.** The log sheet shows a hard-coded event name. Need: create/pick an event (name, date, format, REL), and does
   picking an event set format and REL for the session? (Today they live only in Settings, D3 amended.)
6. **Penalty choices** in the log sheet are No Penalty / Warning / Game Loss only. Need Match Loss, Disqualification, and
   recorded upgrades/downgrades (we have `ipg_adjustments.json`).
7. **Format/REL visibility on Judge** (design open question 1): with no header, a wrong REL silently gives the wrong
   penalty. Recommend a one-line "Commander · Regular REL" link on the describe screen; decide before build.
8. **Typing a rule id on Judge** (open question 6): route straight to the lookup. Cheap; recommend yes.
9. **Rule history and ban context (D3)** are deferred; the data-pack format should still carry `id_moves` so citations from
   older calls can be translated later.
10. **Success measures** are not defined. Proposals for the owner to pick (number + date): Quick situation-match accuracy
    on the eval set; median time from Submit to call on a mid-range Android; share of logged calls marked Overridden
    (only once there is opt-in telemetry or accounts); appeal rate and donor rate. Instrumentation ships with each feature.
11. **Personas are drafts.** Run the prototype past 3 to 5 store judges and grinders before Phase 2 (`discovery-conventions.md`).

### 5.2 Legal and policy (resolve before launch)

12. **Wizards Fan Content Policy and trademarks.** Our understanding is that the policy restricts charging for access to fan
    content and using Wizards' marks/logos; researched in `reference/legal-and-store-research.md`: access must be free. Owner decision: no paid tier; extra AI judge appeals are sold on top of a free allowance (risk recorded in
    `appeals-and-donations.md`). Write to Wizards before paid packs go live. Also check the store listing wording.
13. **Redistributing rules documents** verbatim inside an app (especially a paid one). Confirm what the documents' terms allow.
14. **Scryfall terms.** Our understanding is that Scryfall does not allow paywalling its data and requires images unaltered
    with artist credit. Keep card data in the free tier (the prototype already does) and confirm caching of the bulk file.
15. **The Wizards patent application** noted earlier: claims still unread. Have them read before building the ruling flow.
16. **Minors.** Players include children. Accounts need an age gate and a decision on COPPA / GDPR age of consent; no
    accounts for under-13s is the simplest position.

### 5.3 Technical

17. **Data-pack update channel**: signing key management, rollback to the bundled pack, and what a logged call shows when
    its pack is older than the installed one.
18. **Card data size**: a full Oracle pack is tens of MB uncompressed. Options: bundle names only and cache Oracle text on
    lookup, or download the full pack on Wi-Fi after install. Measure first.
19. **Cold start and memory** on a low-end Android with the rules index in memory (parse ~2 MB JSON plus search tables). Set a
    budget (e.g. interactive in < 2 s) and test on a real device.
20. **Voice**: on-device recognition coverage varies by OS version and language; define the fallback (server
    recognition would send audio off the phone, so decide whether that is ever allowed, and only with consent).
21. **AI cost and abuse**: per-user daily caps, global budget alarm, topic guardrail (rules questions only), prompt-injection
    handling for pasted card text, and the kill switch.
22. **Web target** later: offline web needs a service worker and IndexedDB; keep it read-only (no call log) until accounts.
23. **Localization**: rules exist only in English. Externalize UI strings from day one; translate UI later, never rule text.
24. **Fonts**: bundle Manrope and Inter (no Google Fonts call at runtime: offline and privacy).

---

## 6. Phased build plan

Each phase is a set of vertical slices. Every slice gets a ticket (`/queue`) with outcome, non-goals and testable
acceptance criteria before it is built, then TDD via `/develop` and `/verify`. Phases 0 to 3 are a usable free MVP.

### Phase 0. Decisions and foundations
- Owner decisions in section 9; legal checks 12 to 16 at least started.
- ADR: stack (this doc, section 2) and the tenancy/identity shape (section 4).
- Monorepo with npm workspaces; extract **rules-core** from `mcp/` with zero behaviour change (MCP tests, scenarios and
  REL tests stay green: that is the acceptance test).
- `packages/contracts` with the Call, Answer and DataPack schemas.
- Data-pack build step in `make build`; `make check` covers it.
- CI: lint, typecheck, unit tests, `make all`, `make check`, secret scanning, dependency audit (section 7).
- Expo app skeleton: tabs, design tokens from design-principles section 6 (light/dark/system), fonts, a11y lint.
- Environments block in CLAUDE.md (local, staging, production; deploy triggers) before anything deploys.

### Phase 1. Offline rules (free)
- Settings: format, REL, theme, rules-data versions.
- Rulings: search (rule id, keyword, question), Common questions (all 22) with grouped "See all", lookup screen with
  scope chip and verbatim quotes by REL.
- Offline banner and "Saved on this phone" states.
- **Acceptance highlights**: every quote rendered equals `index/rules.jsonl` text; works in airplane mode; VoiceOver/TalkBack pass on all screens.

### Phase 2. Judge, Quick mode (free, offline)
- Curated call templates + validation + scenarios (gap 1). Measure the kill criterion before polishing UI.
- Describe screen, clarifying question (Regular REL only, where it changes the call), the call thread (answer anatomy
  section 3 of design-principles), evidence rows, Show to judge, quick-reply chips, "Call updated / Call stands".
- Weak-match path (choose a situation) and the game-rules path (rules + cards, no headline).
- Keyboard fit on real iOS and Android devices.

### Phase 3. Call log and export (free, offline)
- SQLite schema per section 4 (UUIDv7, UTC, snapshot, outbox, audit of decision edits).
- Log sheet (decision, full penalty list, notes, event), saved call view, call log (group by event, search, filter).
- Events: create/pick (gap 5).
- Export: plain text (copy/share), PDF (print), **JSON** (versioned, round-trip tested).
- Backup reminder: until accounts, the call log lives only on the phone (say so; offer JSON export).

### Phase 4. Cards and legality
- Card-name recognition in descriptions; Oracle text pack or cache (gap 18); legality pack with retrieval dates; images online.
- Premodern labelled community-run.

### Phase 5. Voice
- On-device dictation on Describe and reply box; transcript editable; nothing auto-sends; typed text never dropped.

### Phase 6. AI judge appeals (free allowance, paid extras) and donations. **AI tabled 2026-12-07** (cost; see `appeals-and-donations.md`); donations only for now.
- API service (Hono): `/v1/answer` streams a structured answer; Claude with tools over rules-core; Zod-validated output;
  every cited id must resolve; `check_ruling_scope` must pass or the answer is withheld with a message.
- Eval suite (section 7.3) gating any prompt or model change; prompt files versioned in the repo.
- Per-install and per-user limits, global monthly budget with alarms, kill switch, cost dashboard; donation tips via
  store billing, at most two contextual asks. Details in [appeals-and-donations.md](appeals-and-donations.md).
- Privacy: tell users the description is sent to an AI provider; no account data sent; voice audio never sent.

### Phase 7. Accounts and sync
- Managed auth, Postgres schema (users, orgs, memberships, events, calls, call_revisions), sync endpoints draining the
  outbox, claim-local-data flow, carry the install's appeal usage to the account.
- Account deletion in-app (store requirement), data export from the server, retention policy, backups with one restore drill.
- Staging environment becomes mandatory here (others now depend on it).

### Phase 8. Events and escalation (D4)
- Event staff roles, head-judge inbox, priming on/off per event, notifications.
- Privacy design first (who sees which call, player names in notes), and confirm overlap with Judge Orbit (D4 open).

### Phase 9. Launch readiness
- Store listings, privacy nutrition labels / data-safety form, TestFlight and Play internal testing with real judges,
  accessibility audit, security pass, launch checklist (`launch-conventions.md`). Deploy ≠ release ≠ launch.

---

## 7. Code quality and non-functionals

### 7.1 Code quality
- `tsc --strict` everywhere, no `any` without a comment; ESLint (typescript-eslint strict, react-hooks,
  `eslint-plugin-react-native-a11y`) + Prettier; enforced in CI and a pre-commit hook.
- Vertical slices with explicit module entry points; lint rule forbids importing another slice's internals.
- Schemas are the single definition of types (Zod `infer`); no hand-restated types.
- Constants for REL names, penalties, formats, decisions in one place (the prototype duplicates them).
- Every change runs the review checklist in `coding-conventions.md`; AI-written diffs reviewed like a junior's PR.
- Dependencies earn their place (`dependency-conventions.md`); Renovate weekly with grouped updates; lockfiles committed.

### 7.2 Testing (TDD for every functional change)
| Level | What | Tool |
|---|---|---|
| Unit | rules-core search, situation matching, template assembly, scope check, export builders, sync reducers | Vitest |
| Property | every template's cited ids resolve; every situation × every REL yields a scope-valid call; every quote equals the index text; export → import round-trips; UUIDs unique and time-ordered | fast-check |
| Data | existing `make validate` + new template validation; data-pack hash matches its manifest | Python + Vitest |
| Component | screens render every state (empty, loading, offline, error, success), a11y props present | React Native Testing Library |
| Contract | API requests/responses validated against `packages/contracts` on both sides | Vitest |
| E2E | C1 to C4 flows on iOS and Android simulators, airplane mode, dark mode, large text | Maestro (Playwright for web later) |
| Regression | `tests/scenarios.json`, `rel_scenarios.json`, `rel_rulings.jsonl` run against rules-core | existing + Vitest |

### 7.3 AI quality (Appeal)
- **Evals are the unit tests**: a versioned set built from `tests/` scenarios, `validation/cases.jsonl` (outside sources
  restated in our words) and real anonymized descriptions once available. Scored automatically on: correct situation,
  correct remedy for the REL, citations valid, scope check passes, hedged headline, refuses or says "call a judge" when
  unsure. A change to prompt, model or tools must not lower the score; results stored per run.
- Structured output is a contract (Zod); invalid output is retried once, then the app falls back to the Quick answer.
- Model versions are releases: pin model ids, roll forward behind a flag, compare evals before switching.

### 7.4 Security
- Secrets only in the host's secret store and EAS secrets; nothing in the repo or app bundle (gitleaks in CI).
- The API validates every input with Zod; the client is never the authority (entitlement, roles, escalation visibility).
- Auth: short-lived JWTs from the provider, verified server-side; rate limits per user and per IP; CORS locked down.
- LLM output treated as untrusted: rendered as text only, ids resolved against the index, no tool can write data.
- Data packs signed; the app rejects an unsigned or mismatched pack.
- SAST (CodeQL), dependency audit, and a security pass before Appeals and before accounts (`security-conventions.md`).
- MFA on every account that reaches production (cloud host, database, Apple, Google, Anthropic console).

### 7.5 Privacy
- Classify: descriptions and notes may contain player names (personal); voice audio (never leaves the device);
  account email (personal). Collect the minimum.
- No PII in logs, traces or analytics; Sentry scrubbing on; LLM traces store hashes or redacted text by default.
- Retention and deletion are features: in-app account deletion, server export, documented retention per table.
- Breach-notification plan before the first account exists.

### 7.6 Accessibility (WCAG 2.2 AA)
- Native semantics: `accessibilityRole`, labels on icon buttons, `accessibilityState` for toggles/tabs (replaces the
  prototype's `aria-pressed`/`aria-current`).
- **Dynamic Type / font scaling**: the prototype uses fixed pixel sizes; the app must scale to the largest accessibility
  sizes without clipping (test in E2E with large text).
- Contrast check of every token pair in both themes in a unit test (fails CI below 4.5:1, 3:1 for large text); the
  brass tag and muted-on-inset pairs need checking first.
- Never colour alone (badges carry words); reduced motion honoured; focus moves into sheets and back on close.
- Manual VoiceOver and TalkBack pass on every flow per release; automated a11y lint in CI.

### 7.7 Performance and reliability
- Budgets: interactive < 2 s cold start on a mid-range Android; Quick answer < 300 ms; AI first token < 3 s (p75).
- Crash-free sessions ≥ 99.5 % (Sentry release health) as a release gate.
- Offline is a first-class state, tested in E2E, never an error screen.

### 7.8 Delivery and operations
- Environments: local → staging → production; same commit promoted; EAS update channels match.
- Over-the-air JS updates (EAS Update) for fixes; native changes go through store review; data packs through the pack channel.
- Flags with owner and expiry; AI kill switch and cost alarms; structured logs; uptime check on the API.

---

## 8. What is reused from this repo

| Existing | Use in the app |
|---|---|
| `index/rules.jsonl`, `glossary.json`, `keywords.json`, `aliases.json`, `xrefs.json` | Offline data pack: lookup, search, citations |
| `index/infractions.json`, `bridges.json`, `ipg_adjustments.json` | Situation matching, REL remedies, penalty upgrades/downgrades |
| `index/versions.json`, `id_moves.json` | Effective dates on every quote; translating old citations |
| `mcp/src` search and tools | Becomes `packages/rules-core` |
| `tests/*.json*`, `validation/` | Regression tests and the first AI eval set |
| `product/design-principles.md` | The UI spec; tokens and answer anatomy |

---

## 9. Decisions needed from the owner

1. Approve the stack (section 2), in particular **Expo native first, web later**.
2. Hosting and identity provider: Supabase (Postgres + Auth) vs Neon + Clerk. Recommendation: Supabase, with logic in our Hono API.
3. Kill criterion for Quick mode's situation matching (gap 1), and the fallback if it fails.
4. Success measures (gap 10): which numbers, by which dates.
5. Legal items 12 to 16, especially confirming with Wizards and Scryfall that paid extra AI judge appeals (free allowance first) and donation tips are acceptable.
6. Show format and REL on the Judge screen (gap 7) and route rule ids typed on Judge (gap 8).
7. Events: how they are created and whether an event sets the format and REL (gap 5).
8. Card data strategy (gap 18) and whether server speech recognition is ever allowed (gap 20).
