# Design principles: Judge!

Hand-written product documentation (not generated; safe to edit). **Read this before building any screen.**
Goals come from [design-decisions.md](design-decisions.md) (D1 to D4), users from [personas.md](personas.md), evidence from
[research/2026-12-05-player-judge-research.md](research/2026-12-05-player-judge-research.md). Where this file and a decision disagree, the decision wins.

> **Status: draft, updated 2026-12-07 to match prototype v2.** Nothing here is built. The clickable prototype is a Claude
> artifact (HTML, not in this repo), titled "Judge! prototype v2"; v1 survives as a page of the older design canvas "Judge! – UI Prototype".
> The screens follow the challenge workflows C1 to C4 in the owner's doc "Judge! – Goals, personas and challenge workflows".
> Design-research sources are mostly design blogs and vendor guidelines, not controlled studies: treat them as starting
> points, and test with real users (personas are still drafts).

## 1. What the app is for

One tool that answers "what is the ruling, and what applies here?" with the verbatim rule and its effective date.
The app **proposes**. The judge makes the final call.

| Goal (decision) | What it means for the UI |
|---|---|
| **D1** One tool for all personas | No persona modes, no role picker. One layout serves every persona. Differences come from the format and REL setting (D3), never from who the user is. |
| **D3** Format + REL | Set once in Settings, at the top, and applied to every screen. They are independent: format selects the ban list only; REL selects the penalty. Every pairing is valid. Answers restate the setting they used. |
| **D2** Common-mistakes quick reference | Delivered as **Common questions** on the Rulings tab (section 2). Each opens verbatim text for the current REL, with dates. |
| **D4** Call log and escalation | The **call log** (local, on the phone) is in the prototype: log, review, search, export. Escalation and sync need accounts and a server: shown, marked planned. |
| **D3** Ban lists and rule history | Still deferred. Card legality appears beside Oracle text on answers (mock data in the prototype). |
| Research gaps | Plainly say which fix applies at Regular REL (X4). Fast, citable, offline lookup (J1, X3). A clear "call a judge" signal for edge cases (P5, X9). Version history (J2). |

## 2. Information architecture

```
Tabs:     Judge  |  Rulings  |  Settings          (no header bar)
Judge:    describe → one question (sometimes) → the call, as a chat thread
Rulings:  search · Recent calls (See all → Call log) · Common questions (See all → all, grouped)
Settings: Format · Competition level · Answers · Appearance · Your data · Rules data
Sheets:   Log this call, Export, Support Judge! (donation), Appeal the ruling, Show to judge (full screen)
```

- **One place per control.** Format and REL live only in Settings. No screen asks for them again.
- **Tab icons:** a raised hand (Judge), a question mark in a circle (Rulings), a cog (Settings). Tabs navigate; they never act.
- **No header.** The v1 lens chip was removed (owner, 2026-12-07): it read as awkward. Answers carry the setting they used instead.

### Judge (C1): describe, then talk it through
- **Describe:** the title "What happened?", one text box that fills the screen down to a mic button and **Submit**. Nothing else on the screen: no disclaimer line, no "other player's side" button, no recent calls.
- **One question first:** only when the answer would change the call. In v2 this happens at Regular REL only (for example "Does the forgotten trigger say 'may'?"); at Competitive and Professional the IPG remedy does not depend on it, so the app goes straight to the call.
- **The call is a chat thread.** The user's words appear as a bubble; the answer follows (section 3). A reply box with mic and send is pinned above the tab bar. Either player adds information or pushes back there, in their own words, and suggested quick replies sit at the end of the answer. The app re-checks and shows **Call updated** or **Call stands**; the earlier call shrinks to a one-line card above. Follow-ups are kept with the call when it is logged or exported.
- **Keyboard:** when the on-screen keyboard opens, the view fits above it: the tab bar hides and the title shrinks so the field and Submit (or the reply box and send) stay visible.

### Rulings (C2, C3)
- **Search:** rule number, keyword, card name or question; results are labelled Rule, Card or Question.
- **Recent calls:** the latest three logged calls, newest first, with the judge's decision as a labelled badge. **See all** opens the **Call log**: grouped by event, searchable (titles, notes, events, format, REL, rule ids), filterable by decision (All, Accepted, Changed, Overridden).
- **Common questions:** the six most common, then **See all** for the full list (22 in v2) grouped as Game errors, Decks and cards, Tournament conduct, Communication, Game rules, with its own search.
- **Lookup** (a question, rule or card): the title, a scope chip ("Depends on event type", "Same at every event type" or "Card · Oracle text"), the verbatim text for the current REL with dates, card Oracle text and legality where relevant, and **Describe the situation**, which carries a starting sentence into Judge. A lookup never proposes a call on its own.
- **Ordering is an estimate.** No published source counts judge calls by type. Judge Program material says Game Play Errors are the infractions issued most often, so game errors come first; the situation list comes from `index/infractions.json`. Revisit with real call data.

### Logging and export (C3, C4)
- **Log call** on every answer opens a sheet showing what is saved (situation, proposal, citations, format, REL, event). The judge records **Accepted, Changed or Overridden**, a penalty at Competitive and Professional REL, and notes. The app saves its proposal and the decision separately and never stores its proposal as the decision. After saving, the button reads **Logged** and opens the saved call.
- **A saved call** shows the judge's decision first, then what Judge! proposed with its citations, then Export and Escalate (planned).
- **Export** builds plain text: situation (with follow-ups), proposed call, rules with effective dates (excerpts marked), card text, and the judge's decision when logged. Parts toggle on and off. Copy works; Share and PDF depend on the platform.

### Settings, grouped by how often each changes a ruling
1. **Format** (picks the ban list; Premodern labelled community-run).
2. **Competition level** (picks the penalty).
3. **Answers:** appeals left this month, and **Support Judge!** (donation). Everything is free; see `appeals-and-donations.md`.
4. **Appearance:** System, Light, Dark.
5. **Your data:** call log count with Open; sync with an account (planned).
6. **Rules data:** each document with its effective date; saved on the phone for offline use.
7. Prototype-only controls (plan, online) sit last in a dashed box and are not part of the app.

## 3. Answer anatomy (applies to every ruling)

1. The user's words, as a chat bubble (and earlier turns above, collapsed).
2. **Call updated / Call stands** banner, after any follow-up.
3. **What I understood:** the facts the call rests on, as short bullets, with the format and REL used. This is where a misunderstanding gets caught.
4. **Proposed call** card: the brass "Proposed call" tag, a hedged headline, the consequence, the basis line ("Applies at Regular REL: JAR fix; IPG penalties do not apply", or "A game rule: applies at every event type"), then **Show to judge**, **Log call** and **Export**.
5. **Appeal the ruling** button. An appeal answer is visually different from the call, tagged "AI review · not an official ruling", and the appeal screen says it is answered by an AI assistant, not a human judge.
6. Evidence rows, each showing a summary before it opens: **Rules** (the cited ids; opens to verbatim text with effective dates and a note naming the section, "excerpt" where shortened, and the IPG penalty), **Cards** (Oracle text, legality in the current format, image online only), **Steps** (how to apply it).
7. Quick replies and the reply box (section 2).

Copy rules: headlines are hedged ("Likely…"); never "the ruling is". Do not invent rule numbers or quotes. Do not paraphrase rule text inside a quote block; mark excerpts. "A proposal from the rules text. The judge makes the final call." appears on Show to judge and in exports, not on the Judge screen.

## 4. Principles, with evidence

| Principle | Evidence | In the UI |
|---|---|---|
| Tabs are for navigation, not actions; short labels; flatter hierarchy | [Apple HIG, tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) | Three tabs; Submit, mic and send sit on the screen, not in the tab bar. Call log and all common questions are one tap below Rulings, not tabs of their own. |
| Offline must not look like an error; do not rely on colour alone; say what still works | [Google offline and sync guidelines](https://developers.google.com/open-health-stack/design/offline-sync-guideline), [web.dev offline UX](https://web.dev/articles/offline-ux-design-guidelines) | Soft blue-grey banner listing what works; "Saved on this phone" labels; effective dates in Settings. |
| Voice: let people review and edit the transcript before sending; never drop typed text | [Android Authority on Google voice search](https://androidauthority.com/google-voice-search-big-revamp-3693696), [AssemblyAI dictation guide](https://assemblyai.com/blog/dictation-features) | Live transcript, then "Done, edit before sending"; spoken text appends to typed text; nothing sends automatically. |
| Citations should be visible and styled differently from the answer; evidence as progressive disclosure | [NN/g on explainable AI](https://www.nngroup.com/articles/explainable-ai/), [ServiceTitan evidence disclosure](https://anvil.servicetitan.com/docs/kits/ai-kit/patterns/evidence-disclosure) | Call first; rule ids visible on the closed Rules row; each opens to verbatim text. |
| One sheet, one job | [NN/g on bottom sheets](https://www.nngroup.com/articles/bottom-sheet/) | Log, Export, Appeal, Support and Show to judge are each one sheet. |
| Trust and weight: navy and slate with one restrained accent | [law firm palettes](https://www.inspoai.io/blogs/law-firm-color-palette), [corporate palette guide](https://madegooddesigns.com/?p=7372) | Palette in section 6. No saturated or playful colours near rulings. |
| Dark theme: dark grey-blue not pure black, lighter surfaces for elevation, desaturated accents | [Material dark theme](https://m2.material.io/design/color/dark-theme), [Toptal dark mode tips](https://www.toptal.com/designers/ui/dark-mode-ui-design-tips) | Dark tokens in section 6; elevation by surface lightness. |

Not sourced (design judgement, test before relying on it): the reply box at the bottom for thumb reach; answer-first layout raising trust; follow-ups in one thread instead of a separate form (owner decision, 2026-12-07).

## 5. Offline and online

| Feature | Offline | Online |
|---|---|---|
| Describe and get a Quick call (assembled from the indexes) | Works | Works |
| Common questions, rule and card-text lookup | Works | Works |
| Call log (local), export as text | Works | Works; sync later with accounts |
| Rule history (from `id_moves.json`, release diffs) | Works (deferred) | Works (deferred) |
| Ban lists, card legality | Shows the saved list with its retrieval date | Refreshes from source |
| Card images | Not available; Oracle text only if cached | Works (Scryfall) |
| Appeals (free, limited) | Not available; say so; the engine's ruling still works | Works |
| Escalation to head judge | Queue (planned) | Works (planned) |

Free is the text search and must stay usable offline. Anyone who uses the LLM feature pays; the LLM is online only. Card images are online only so local storage stays small.

## 6. Visual system

**Type.** Manrope 700/800 for headings, Inter 400 to 700 for text. Body 16 px minimum; headings tight (-0.03em). Large titles per screen (34 to 38 px); section headings (Recent calls, Common questions, groups) are Manrope 800 at 22 px, with **See all** right-aligned in the accent colour.
**Shape.** Cards radius 24 to 30, sheets 34 at the top, controls fully rounded. Soft shadows in light; surface lightness in dark. Touch targets 44 px or more.
**Motion.** Answers rise in (about 0.4 s), sheets slide up, buttons press to 97%, skeletons while loading. Honour `prefers-reduced-motion`.
**Theme.** Settings has System, Light, Dark. Default is System and follows the phone live.

| Token | Light | Dark | Use |
|---|---|---|---|
| bg | `#EEF1F5` | `#0B1220` | Screen background |
| surface | `#FFFFFF` | `#141D2E` | Cards, sheets |
| inset | `#F4F6F9` | `#1B2638` | Quote blocks, export preview |
| line | `#E2E7EE` | `#263249` | Hairlines |
| ink | `#0F1B2D` | `#E8EDF5` | Text |
| muted | `#566274` | `#9AA7BD` | Secondary text |
| navy | `#14284B` | `#1C3461` | Proposed call card, user bubbles |
| primary / onPrimary | `#14284B` / `#FFFFFF` | `#DCE6F7` / `#0B1220` | Primary buttons, active tab |
| accent | `#2A5BB5` | `#8DB0F2` | Links, citations, focus |
| brass / onBrass | `#C2A15A` / `#231A06` | `#D4B36C` / `#231A06` | Only the "Proposed call" tag. |
| ai (bg / ink) | `#E1EEEE` / `#0E4F52` | `#12363A` / `#8FD8DB` | Appeal answers |
| offline (bg / ink) | `#E3E9F2` / `#2B3B55` | `#1B2A45` / `#BDD0F2` | Offline banner |
| ok (bg / ink) | `#DFF0E6` / `#1C5A37` | `#173A28` / `#9FDDB7` | Accepted badge, Call stands |
| changed (bg / ink) | `#F6EBD3` / `#6B4A0E` | `#3A2F17` / `#E9C981` | Changed badge, Call updated |
| overridden (bg / ink) | `#F6DFE2` / `#7A2330` | `#41202A` / `#F2AEB9` | Overridden badge |
| REL dots | `#2E8B57` / `#B7791F` / `#B23A48` | same | Regular / Competitive / Professional, always beside a text label |

Badges and banners always carry their word (Accepted, Changed, Overridden, Call updated, Call stands); colour is never the only signal.

## 7. Accessibility checklist
- Real `button`, `a`, `input` elements; icon-only buttons (mic, send) have `aria-label`; decorative SVG is `aria-hidden`.
- Text contrast 4.5:1 or better (3:1 at 24 px and above), both themes.
- Never convey state by colour alone (REL, decision, offline, selected); toggles use `aria-pressed`, the active tab `aria-current`.
- Tap targets 44 px or more; no hover-only actions.
- Respect reduced motion and system theme. Keep the focused field visible above the on-screen keyboard.

## 8. Open questions (from the prototype work, not decided)
1. With the selector gone from the header, should the Judge screen show the current format and REL (a small line linking to Settings) before the user submits?
2. Show the "Show to judge" full-screen view to unsupervised players, or judges only? (D1 says no modes, so likely everyone.)
3. Order and length of Common questions: replace the estimate with real call data (D2 open).
4. Does the keyboard fit hold inside the Claude app's frame on iOS and Android? Test on devices.
5. Escalation privacy and accounts (D4 open).
6. Typing a rule id (for example `903.9a`) on Judge: jump straight to the rule, as Rulings search does?
