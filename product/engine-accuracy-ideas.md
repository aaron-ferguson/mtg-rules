# Making the engine better without AI

Status: ideas for the owner, 2026-12-07. AI appeals are tabled ([appeals-and-donations.md](appeals-and-donations.md)).
"No AI" here means **no paid model at run time**. Small classifiers trained on our own data and run on the phone
cost nothing per question, so they are in scope and flagged as such.

## Where the misses come from (blind tests)

| Area | Result | What the misses have in common |
|---|---|---|
| Situations (300) | 86% within one tap | Right situation is in the top 5 for 88% but top 3 for 85%; misses cluster in look-alike pairs (slow play vs stalling, tardiness, outside assistance, loops, cheating vs an honest error). The test's wording differs from ours. |
| Card questions (60, cards picked) | 60% yes, 22% partly | No answers: deciding stack/casting rule not retrieved (6), a nearby ruling misleads (6), a basic game-concept rule missing (4). Free text adds 11 cards never detected. Answers that work come mostly from **official card rulings**, rarely from the top-5 rule list, which is often generic. |

The pattern: **the engine knows the answer more often than it shows it.** The gains are in asking better, matching
smarter, and reusing answers that already exist.

## Patterns to use

### 1. Ask like a judge does (structured intake)

Judges don't parse a story; they ask four or five fixed questions: who, what object, which zone, was it caught and
when, on purpose? Situations differ by a few of these facts.

- **Fact slots:** extract actor, object (card, deck, life, clock), zone, timing (before/after draw, during combat),
  caught-by, intent words. Rank situations by matching slots, not just words.
- **One best question:** when the top candidates are close, ask the single question that best splits them
  (information gain over the candidates' slot profiles, like a "20 questions" game). Example: slow play vs stalling →
  "Do you think they were doing it on purpose?"
- **Look-alike pairs get a curated question each** (about 15 pairs cover the weak categories).
- Ceiling check: with the right one-question split among the top 5, situations rise from 85% to about 88% on the
  last blind set; the rest has to come from wording (pattern 3).

### 2. Reuse answers that already exist (answer bank)

The best card answers we found were someone's published ruling. Make that the main path:

- **Ruling transfer by mechanic.** A Scryfall ruling about "dies" triggers on one card answers the same question for
  every card with the same pattern. Tag every official ruling with the mechanic features of its card's Oracle text
  and retrieve rulings from *similar cards*, not just the named ones.
- **Q&A bank** from sources allowed by `validation/sources.json`: release-notes Q&As (every set has dozens), Magic
  Judges rules tips and quizzes, judge-written scenarios. Restated in our words and keyed by cards and mechanics.
  Then "has this been asked before?" is a nearest-neighbour lookup.
- **Feedback as data:** each "Which of these happened?" tap is a free label. With opt-in, real taps become the
  training and test sets.

### 3. Learn the players' words cheaply

- **A tiny on-device classifier** (naive Bayes or logistic regression over word and character n-grams) trained on
  labelled descriptions, voting alongside the lexicon and search. Kilobytes, milliseconds, no per-use cost.
- **Mine judge texts for vocabulary:** IPG/JAR examples, judge blog articles and exam-style questions give phrasing
  for each situation that our lexicon lacks.
- **Typos and dictation:** fuzzy and phonetic matching for words and card names ("thought sees", "ragavan").
- *Optional, one-off:* generating paraphrases with a model at build time costs a few dollars once and nothing per
  user. Flagged because it is still AI; skip if you want none.

### 4. Turn cards into features, and interactions into recipes

- **Parse Oracle text into mechanic tags** (regex, not AI): enters/dies/leaves triggers, "instead" replacement,
  "as … enters", copy, X, alternative and additional costs, cost changes, "can't", static P/T changes, control
  change, tokens, counters, double-faced.
- **Interaction recipes keyed on tag pairs:** trigger × zone change, replacement × replacement, copy × X, control
  change × trigger, layers × timestamps. About 40 cover most table questions; each is a short decision tree with
  cited rules, validated like `curated/infractions.json`.
- **Question shape:** "Can I respond to…", "Does X trigger when…", "How much damage…", "Who controls…" each point to a
  small rule family; boost that family and demote the generic rules that show up for every question.

### 5. Calculate instead of search, where the answer is a number

Deterministic calculators give exact answers for the "number" questions (12 of the 60 card cases):

- combat damage (first strike, double strike, trample, deathtouch, lifelink, damage assignment);
- the stack (last in, first out; what resolves when, what fizzles);
- state-based actions after an event (lethal damage, 0 toughness, legend rule, counters cancelling).

The player fills in a small form; the app shows the steps with the rule for each.

### 6. Let the player pick, not type

- **Card picker with autocomplete** instead of detection from prose (fixes 11 of the free-text misses outright;
  picked cards scored 60% vs 52% typed).
- **Scenario builder:** cards, the zone each is in, and what happened in order. Structured input makes patterns
  4 and 5 reliable.
- **Show "what decides it"** (the two or three facts the answer depends on) so a player can see a wrong assumption.

### 7. Rank smarter

- Follow the rules' own cross-references (`refs` in `index/rules.jsonl`) and the glossary from the rules that match.
- Penalise rules that appear for most questions (a document-frequency penalty over past results).
- Prefer an official ruling on a named card over any general rule when it shares the question's key words.

## Suggested order (most gain for the effort first)

| # | Change | Fixes | Effort |
|---|---|---|---|
| 1 | Card picker + fuzzy card names | 11 card misses (free text) | Small |
| 2 | One best question + look-alike pair questions | Situations 85 → ~88% | Small–medium |
| 3 | Ruling transfer by mechanic + Q&A bank | "rule not retrieved" and misleading rulings | Medium (data gathering) |
| 4 | Question-shape routing + generic-rule penalty | Generic top-5 lists | Small |
| 5 | Calculators: combat, stack, state-based actions | Number questions | Medium |
| 6 | On-device classifier trained on labelled text | Wording misses | Medium; needs labels |
| 7 | Mechanic tags + 40 interaction recipes | Multi-card interactions | Large |

Constraint: Scryfall's bulk host is blocked here; ruling transfer needs the bulk rulings file (5.5 MB), downloaded
from a network that allows it, or paged from the search API.

Measure each step on **fresh blind sets** (situations v3, cards v2), scored once, with the same grader method.
