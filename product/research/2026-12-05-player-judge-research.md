# Player and judge research, 2026-12-05

Hand-written product documentation. Evidence is paraphrased from pages read by research agents on 2026-12-05.
Reddit was **not** reachable (environment service rejected the host); iOS App Store pages were not readable (404).
Counts are distinct pages read, not measured frequencies. "Inferred" means not seen in a source.
Personas: see [../personas.md](../personas.md).

## Judge side (about 20 judge-forum threads read; forum = apps.magicjudges.org/forum/topic/<n>/)

| # | Theme | Evidence | Personas |
|---|---|---|---|
| J1 | Judges build their own offline, cross-linked CR/MTR/IPG/JAR apps because no official one exists (Grand Arbiter 56833, JudgeOrbit 56689, annotated-IPG app 49798, timers 53632) | 6 threads | P2, P3 |
| J2 | No official diff of CR/MTR/IPG between releases (30209, 50708); stale CR pages on the judges' site (55233) | 3 | P3, P5 |
| J3 | Backup / "relevant information" calls are hard and the documents do not state the "why" (56555, 51475, 56542) | 3 | P2, P3 |
| J4 | JAR missed-trigger wording is hard for untrained store judges to apply (48617); lone store judges are pulled from their own matches (48179) | 2 | P2 |
| J5 | IPG edge cases without a clear section (56630) | 1 | P3 |
| J6 | WER pairing deadlocks and update bugs, no documented fix (50489, 46722) | 2 | P2, P3 |
| J7 | No official disqualification FAQ; DQ reporting moved behind a WPN login (56036, 52405) | 2 | P3 |
| J8 | TO prizing/invite rules unclear (56358) | 1 | P2 |
| J9 | Hostile player behaviour, unclear procedure (52694, non-Magic event) | 1 | P2 |

Inferred, not read: exam-prep needs, appeals and call documentation, REL confusion at scale.

## Player side (about 24 pages read: Google Play listings, Wizards Companion feedback board, Wizards/EDHREC Commander articles, judge threads)

| # | Theme | Evidence | Personas |
|---|---|---|---|
| X1 | Companion reliability: login drops, wrong event data ("Cannot Login" 83 votes; "won't stay logged in" 54 votes, 488 comments) | ~4 | P1, P5 |
| X2 | No personal history/records; top five feedback ideas are all history (313, 228, 158, 123, 51 votes); Wizards: "on the backlog" | 2 | P5 |
| X3 | Fast searchable rules inside the player's own app ("Allowing us to see rules", 60 votes); rules-app search is weak; MTG Familiar 2.9 stars | ~4 | P1, P4, P5 |
| X4 | Regular REL confusion: players and store judges unsure which fix applies; at Regular "the JAR is king" (48617, 51220, 51475, 56555, 48969) | 5 | P1, P2, P4 |
| X5 | Missed triggers: policy unclear; judges publish per-set guides (48617, 54851, blog guides) | 3 | P1, P2, P5 |
| X6 | Commander power-level / Rule 0 mismatch; brackets help, unwritten taboos remain | 2 | P1, P4 |
| X7 | Multiplayer etiquette and threat assessment for newcomers | 2 | P4 |
| X8 | Life/commander-damage tracking; Lifetap 4.9 stars well liked | 3 | P1 |
| X9 | Judge call from the app ("Judge call", 64 votes, "on our backlog"); judge rulings are scattered and impermanent (56413) | 2 | P1, P2 |

## Existing tools (read from listings; reviews thin)
- **Judge Orbit** (Android, 100+ downloads, no reviews seen): offline CR/IPG/MTR/JAR, an **REL-aware penalty/fix guide**, a judge-call log, flashcards. Closest competitor. An earlier, unopened search summary mentioned a forum post reporting wrong IPG penalties in it: unverified.
- **MTGRules** (4.3 stars): simple rules viewer; search weak. **MTG Familiar** (2.9 stars): once a daily lookup tool, now slow.
- **MTG AI Commander - Verdict**: AI rulings, no reviews, no sign of citations.
- **Magic Companion** (4.6 stars, 17.3K reviews): events and pairings; no rules search, no history.
- **Lifetap** (4.9), **Moxtopper** (4.0, 5 reviews): life/commander damage.

## Verified gaps
1. No official offline, linked, searchable reference; judges keep building their own (J1).
2. No document diff between releases (J2).
3. No **player-facing** citable lookup that says plainly which fix applies at Regular REL (X4). Judge Orbit is judge-facing and unproven.
4. Missed-trigger help exists only as static blog posts (X5).

## Not covered / next
Reddit; iOS reviews; Rule 0 conversation tooling; appeals; exam prep.
