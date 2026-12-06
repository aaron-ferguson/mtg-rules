# Personas

Hand-written product documentation (not generated; safe to edit). Referenced by ID (e.g. `P3`) from research and design docs.

> **Status: draft, 2026-12-05.** Personas are hypotheses drawn from a first, thin research pass (search summaries only).
> Research: [research/2026-12-05-player-judge-research.md](research/2026-12-05-player-judge-research.md) (Reddit and iOS reviews not covered). Personas remain drafts until validated with real users.

| ID | Persona | Primary document(s) | REL context |
|---|---|---|---|
| P1 | Casual Commander player | CR | Regular / none |
| P2 | Store judge / tournament organizer | JAR, MTR | Regular REL |
| P3 | Competitive judge (L2+) | IPG, MTR, CR | Competitive / Professional |
| P4 | New player or new judge | CR, JAR, MTR | Regular |
| P5 | Tournament grinder | CR, MTR | Competitive |

## P1 — Casual Commander player
- **Context:** kitchen-table and LGS pods; mixed power levels; informal rules enforcement.
- **Goals:** a fun game without stalls; settle rules disputes quickly and fairly; match decks to the pod.
- **Frustrations (hypothesised):** power-level and bracket mismatch; rules arguments with no neutral referee; stack and trigger tracking; unreliable life counters.
- **Needs from this product:** an answer with the verbatim rule, in plain words, fast enough to end a dispute.

## P2 — Store judge / tournament organizer
- **Context:** runs FNM, prereleases and store events at **Regular REL**; may be the only judge in the room; often not certified above L1.
- **Goals:** correct, friendly, consistently scoped rulings; keep rounds on time.
- **Frustrations (hypothesised):** finding the right rule or policy under time pressure; unsure whether IPG penalties apply (they do not at Regular REL); event software reliability.
- **Needs:** situation-to-ruling lookup with the JAR fix, REL scoping built in, citations they can show a player.

## P3 — Competitive judge (L2+)
- **Context:** Competitive and Professional REL; works the floor, head-judges, handles appeals.
- **Goals:** exact IPG penalties, upgrades and downgrades; documented, consistent calls.
- **Frustrations (hypothesised):** documenting calls for appeals; tracking policy updates and rule renumbering; document fragmentation (CR, MTR, IPG, JAR).
- **Needs:** version-dated citations, penalty checking, a call log.

## P4 — New player or new judge
- **Context:** learning the game or studying for the L1 exam (rules and Regular-REL policy).
- **Goals:** learn why a ruling is what it is; build confidence.
- **Frustrations (hypothesised):** dense documents; not knowing which document applies; intimidation at the table or the exam.
- **Needs:** explanations tied to verbatim text, practice questions, clear signposting of which document governs.

## P5 — Tournament grinder
- **Context:** plays Competitive REL events regularly; knows the game well; wants to verify their own knowledge, not be taught from scratch.
- **Goals:** quickly double-check an interaction, a shortcut, a procedure or what they may do (communication, shortcuts, missed triggers) before or during an event, so they avoid penalties and know when to call a judge.
- **Frustrations (hypothesised):** unsure of exact MTR/IPG procedure; fear of an avoidable penalty; no time to search long documents between rounds.
- **Needs:** a fast, exact-id, one-screen answer with verbatim text and the effective date; a clear "call a judge" signal for edge cases.
