# Design principles: Judge!

Hand-written product documentation (not generated; safe to edit). **Read this before building any screen.**
Goals come from [design-decisions.md](design-decisions.md) (D1 to D4), users from [personas.md](personas.md), evidence from
[research/2026-12-05-player-judge-research.md](research/2026-12-05-player-judge-research.md). Where this file and a decision disagree, the decision wins.

> **Status: draft, updated 2026-12-06.** Nothing here is built. The clickable prototype that applies it is a Claude design artifact
> (not in this repo); this file is the reference we build from. Design-research sources are mostly design blogs and vendor
> guidelines, not controlled studies: treat them as starting points, and test with real users (personas are still drafts).

## 1. What the app is for

One tool that answers "what is the ruling, and what applies here?" with the verbatim rule and its effective date.
The app **proposes**. The judge makes the final call.

| Goal (decision) | What it means for the UI |
|---|---|
| **D1** One tool for all personas | No persona modes, no role picker. One layout serves P1 to P5. Differences come from the lens (D3), never from who the user is. |
| **D3** Global lens: format + REL | A format and REL selector is always visible and every screen filters through it. They are independent: format selects the ban list only; REL selects the penalty. Every pairing is valid. |
| **D2** Common-mistakes quick reference | Deferred from the first screens (see section 2). Target: first-class, not a help page. Each entry resolves at the lens, with verbatim citation and effective date. |
| **D3** Ban lists and rule history | Deferred (section 2). Ban entries carry source URL and retrieval date; Premodern is labelled community-run. Rule history uses `index/id_moves.json` and release diffs. |
| **D4** Escalation and call log | Deferred; target is a "Log or escalate" action on every ruling. Per-event "priming" setting. Needs accounts and a server: show it, mark it planned. |
| Research gaps | Plainly say which fix applies at Regular REL (X4). Fast, citable, offline lookup (J1, X3). A clear "call a judge" signal for edge cases (P5, X9). Version history (J2). |

Build order follows design-decisions.md: lens and rulings, then common mistakes, then bans and history, then escalation.

## 2. Information architecture

Simplified 2026-12-06 after the first prototype proved too busy. Fewer pieces, one job each.

```
Header:   [ Format / REL lens chip ]   (the only element)
Tabs:     Judge  |  FAQs  |  Settings
Sheets:   Lens, Pro (paywall), Show to judge (full screen)
```

- **One place per control.** Format and REL live only in the lens sheet, opened from the chip at the top right. No wordmark or other controls in the header.
- **Judge** (home): the title "What happened?", one open text field, a mic button, and "Get the call". Nothing else. The user describes the situation in their own words, typed or spoken. No add-card button: cards are shown automatically when an answer involves them.
- **Answer** (replaces the field, "New question" returns): the question echoed, the **Proposed call** card (headline, basis line, "Show to judge"), then one card with disclosure rows: Steps, Rules (verbatim, with date), Cards (image online only). The AI explanation appears only in AI mode.
- **FAQs**: common questions, worded as the question a player asks, tapping one opens its answer. Works offline.
- **Settings**: Appearance (System, Light, Dark), Answers (Quick, free, offline; AI Pro, paid, online), data dates. Prototype-only demo controls (plan, online) are labelled as such.
- Format and REL are not in Settings.

### Deferred, not dropped
D2 (Mistakes quick reference), D3 (ban lists, rule history) and D4 (log and escalation) were cut from the first screen set to keep it calm. They return later, probably as FAQ groups, answer actions or a fourth tab, once the Judge flow is tested with real users. D1 and the D3 lens remain in force.

### The lens (D3)
- Chip shows two lines: format, then REL, plus a status dot beside REL. Always labelled in words; colour is never the only signal.
- Sheet has two groups: Format (Standard, Modern, Legacy, Vintage, Premodern, Commander) and Competition level (Regular, Competitive, Professional). One-line reminder: *format picks the ban list; REL picks the penalty*.
- Rulings state their basis: "Applies at Regular REL: JAR fix; IPG penalties do not apply", or "A game rule: applies at every REL".
- If REL is unknown at a store or casual event, default to Regular REL and say so (AGENTS.md rule 1).

## 3. Answer anatomy (applies to every ruling)

1. The user's question, echoed.
2. **Verdict card**: label "Proposed ruling", headline, the basis line, consequence, actions (*Show to judge*, *Log or escalate*), and the line "A proposal from the rules text. The judge makes the final call."
3. AI explanation (Pro only), visually different from the verdict. States it can be wrong.
4. Proposed steps, tap to check off.
5. Rules behind it: one row per citation (`CR 903.9a`, date), expanding to the **verbatim** text. Citation id plus effective date is mandatory (AGENTS.md rule 4).
6. Cards: image (online only) beside Oracle text.
7. "Also check" ids.

Copy rules: headlines are hedged ("Likely…", "Proposed…"); never "the ruling is". Do not invent rule numbers or quotes. Do not paraphrase rule text inside a quote block.

## 4. Principles, with evidence

| Principle | Evidence | In the UI |
|---|---|---|
| Tabs are for navigation, not actions; short labels; flatter hierarchy | [Apple HIG, tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) | Three tabs; the field, mic and send sit on the Judge screen, not in the tab bar. |
| Offline must not look like an error; do not rely on colour alone; say what still works | [Google offline and sync guidelines](https://developers.google.com/open-health-stack/design/offline-sync-guideline), [web.dev offline UX](https://web.dev/articles/offline-ux-design-guidelines) | Soft blue-grey banner listing what works; "Saved on this phone" labels; last-updated dates on cached data. |
| Voice: let people review and edit the transcript before searching; never drop typed text | [Android Authority on Google voice search](https://androidauthority.com/google-voice-search-big-revamp-3693696), [AssemblyAI dictation guide](https://assemblyai.com/blog/dictation-features) | Live transcript, then "Done, edit before sending"; spoken text appends to typed text; nothing sends automatically. |
| Citations should be visible and styled differently from the answer; evidence as progressive disclosure | [NN/g on explainable AI](https://www.nngroup.com/articles/explainable-ai/), [ServiceTitan evidence disclosure](https://anvil.servicetitan.com/docs/kits/ai-kit/patterns/evidence-disclosure) | Verdict first; AI card in a distinct colour; each rule is a titled row that opens to the verbatim text. |
| One sheet, one job | [NN/g on bottom sheets](https://www.nngroup.com/articles/bottom-sheet/) | Lens, Pro and Show to judge are each a short modal sheet. |
| Trust and weight: navy and slate with one restrained accent; conservative colour in high-stakes moments | [law firm palettes](https://www.inspoai.io/blogs/law-firm-color-palette), [corporate palette guide](https://madegooddesigns.com/?p=7372) | Palette in section 6. No saturated or playful colours near rulings. |
| Dark theme: dark grey-blue not pure black, lighter surfaces for elevation, desaturated accents | [Material dark theme](https://m2.material.io/design/color/dark-theme), [Toptal dark mode tips](https://www.toptal.com/designers/ui/dark-mode-ui-design-tips) | Dark tokens in section 6; elevation by surface lightness. |

Not sourced (design judgement, test before relying on it): placing the composer at the bottom for thumb reach; answer-first layout raising trust.

## 5. Offline and online

| Feature | Offline | Online |
|---|---|---|
| Ask, quick answer (app-assembled from the indexes) | Works | Works |
| Mistakes, general principles | Works | Works |
| Rule history (from `id_moves.json`, release diffs) | Works | Works |
| Log (local) | Works | Works; sync later with accounts |
| Ban lists | Shows the saved list with its retrieval date | Refreshes from source |
| Card images, card lookup | Not available; Oracle text only if cached | Works (Scryfall) |
| AI answers (paid) | Not available; say so and offer Quick | Works |
| Escalation to head judge | Queue (planned) | Works (planned) |

Free is the text search and must stay usable offline. Anyone who uses the LLM feature pays; the LLM is online only. Card images are online only so local storage stays small.

## 6. Visual system

**Type.** Manrope 700/800 for headings and the wordmark, Inter 400 to 700 for text. Body 16 px minimum; headings tight (-0.03em). Large titles per screen (34 to 36 px).
**Wordmark.** "Judge!" is plain text in one colour and one weight. No badges, dots or second colour.
**Shape.** Cards radius 24 to 28, sheets 34 at the top, controls fully rounded. Soft shadows in light; surface lightness in dark. Touch targets 44 px or more.
**Motion.** Answers rise in (about 0.4 s), sheets slide up, buttons press to 97%, skeletons while loading. Honour `prefers-reduced-motion`.
**Theme.** Settings has System, Light, Dark. Default is System and follows the phone live.

| Token | Light | Dark | Use |
|---|---|---|---|
| bg | `#EEF1F5` | `#0B1220` | Screen background |
| surface | `#FFFFFF` | `#141D2E` | Cards, sheets |
| inset | `#F4F6F9` | `#1B2638` | Quote blocks |
| line | `#E2E7EE` | `#263249` | Hairlines |
| ink | `#0F1B2D` | `#E8EDF5` | Text |
| muted | `#566274` | `#9AA7BD` | Secondary text |
| navy | `#14284B` | `#1C3461` | Verdict card, user bubble |
| primary / onPrimary | `#14284B` / `#FFFFFF` | `#DCE6F7` / `#0B1220` | Primary buttons, active tab |
| accent | `#2A5BB5` | `#8DB0F2` | Links, focus |
| brass | `#C2A15A` | `#D4B36C` | Sparingly: the "Proposed ruling" tag and one icon. Never the wordmark. |
| ai (bg / ink) | `#E1EEEE` / `#0E4F52` | `#12363A` / `#8FD8DB` | AI explanation, Pro prompts |
| offline (bg / ink) | `#E3E9F2` / `#2B3B55` | `#1B2A45` / `#BDD0F2` | Offline banner |
| REL dots | `#2E8B57` / `#B7791F` / `#B23A48` | same | Regular / Competitive / Professional, always beside a text label |

## 7. Accessibility checklist
- Real `button`, `a`, `input` elements; icon-only buttons have `aria-label`; decorative SVG is `aria-hidden`.
- Text contrast 4.5:1 or better (3:1 at 24 px and above), both themes.
- Never convey state by colour alone (REL, offline, selected).
- Tap targets 44 px or more; no hover-only actions.
- Respect reduced motion and system theme.

## 8. Open questions (from the prototype work, not decided)
1. Show the "Show to judge" full-screen view to unsupervised players, or judges only? (D1 says no modes, so likely everyone.)
2. Ask AI: single question, or a conversation with follow-ups?
3. Typing a rule id (for example `903.9a`) jumps straight to the rule?
4. Initial Mistakes list and order: by frequency in judge threads (D2 open).
5. Escalation privacy and accounts (D4 open).
