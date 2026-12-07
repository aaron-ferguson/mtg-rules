# Design decisions

Hand-written product documentation. Evidence: [research/2026-12-05-player-judge-research.md](research/2026-12-05-player-judge-research.md). Personas: [personas.md](personas.md).
Status: **proposal, nothing built.** Decisions below are the owner's, 2026-12-05.

## D1. One tool for all personas
No persona-specific modes or apps. The same features serve P1 to P5. The format and REL lens (D3) changes what is shown, not who the app is for. (The "grinder double-check" need is met by fast, exact answers, not a separate mode.)

## D2. Common-mistakes quick reference (replaces "missed-trigger helper")
An FAQ-style quick reference for the most frequent mistakes, each with the resolution at the selected format and REL, the verbatim citation and its effective date. Missed triggers are one entry among many.
- Candidate entries come from the research (missed triggers, backups and shortcuts, illegal cards in a deck, mulligan variants, drawing extra cards, etc.), then from `index/infractions.json`.
- Open: choose the initial list by how often each appears in judge threads, not by guess.

## D3. Global lens: format + competition level
An always-visible selector for **format** (Commander, Modern, Standard, ...) and **REL** (Regular, Competitive, Professional). Every screen filters through it: rulings, the quick reference, ban checks, rule history.
- **Amended (owner, 2026-12-07):** the selector moved from the header into Settings, at the top (Format, then Competition level). It still applies to every screen; answers restate the format and REL they used.
- **Ban lists:** is card X banned in format Y, when, and the context of the ban.
- **Rule history:** when a rule changed and why, using the existing `id_moves` data and release diffs.
- **Decided (owner, 2026-12-05): every format/REL pairing is valid.** Rules determine how cards interact; REL determines the penalty for breaking a rule. They are independent, so the format only selects the ban list (card legality) and never restricts which rules or penalties apply.
- **Initial formats:** Standard, Modern, Legacy, Vintage, Premodern, Commander.
- **Ban-list sources:** pulled online, not stored in `sources/` PDFs, so each entry must carry its source URL and retrieval date.
  - Standard, Modern, Legacy, Vintage (incl. restricted), Commander: the official Wizards Banned & Restricted page (`magic.wizards.com/en/banned-restricted-list`, an approved authoritative domain); ban dates and context from Wizards' announcement posts on the same domain.
  - **Premodern: decided (owner, 2026-12-05): start with Scryfall.** Query `banned:premodern` on `api.scryfall.com` (an approved authoritative domain, now allowed in the environment). Verified 2026-12-05: 33 banned cards returned. Scryfall gives legal/banned status only, no ban dates or context; the owner ranks having the list above having the context. Premodern is community-run and not official Wizards, so label it as such in the app. Ban context from the community site can be added later (it is not on `validation/sources.json` yet).

## D4. Escalation and call log
A judge submits the situation plus their ruling and reasoning to the head judge, or logs it for later reference.
- **Setting per event: "priming" on or off.**
  - On: the head judge receives the situation and the original ruling and why, to move quickly.
  - Off: the call is logged and referenceable after the fact; the head judge hears the situation first-hand and is not primed.
- Open: this is the first feature that needs accounts, a server and shared state; privacy and who-can-see-what must be designed before it is built. It overlaps with Judge Orbit's call log, so confirm what it does first.

## Build order (proposed)
1. Lens (D3) and ask-a-ruling answers scoped by it.
2. Common-mistakes quick reference (D2), which reuses the lens.
3. Ban lists and rule history (D3), gated on a validated data source.
4. Escalation (D4), gated on the server and privacy design.
