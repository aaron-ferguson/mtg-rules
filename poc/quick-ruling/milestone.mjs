// Milestone blind check: does adding the concept guides (concepts.json) change whether the shown evidence answers
// the question? For each case, two evidence packs in random order (X/Y) for an independent grader:
//   base:     confirmed cards with Oracle text, their own rulings top 3, rules top 5 (the round-3 engine)
//   concepts: the same, plus up to 2 concept guides (steps, example, verbatim rule quotes)
// Cards are the confirmed cards (the player confirms or picks them, see confirm_eval.mjs for that step).
// Writes results/milestone_<set>.jsonl (evidence) and results/milestone_<set>_key.json (which is which).
// Prints aggregates only, never questions or answers.
// node milestone.mjs data/holdout/card_cases_v3.jsonl
import { readFileSync, writeFileSync } from "node:fs";
import { answerEvidence, saveCache } from "./card_engine.mjs";
const file = process.argv[2];
const set = file.split("/").pop().replace(".jsonl", "");
const rulesText = new Map(readFileSync(new URL("../../index/rules.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.id, r.text]));
const cases = readFileSync(new URL(file, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const base = (ev) => ({
  cards: ev.cards,
  rulings: ev.rulings.slice(0, 3).map((r) => ({ card: r.card, text: r.text })),
  rules: ev.rules.slice(0, 5).map((id) => ({ id, text: rulesText.get(id) ?? "" })),
});
const out = [], key = {};
let routed = 0, blankOracle = 0;
for (const c of cases) {
  const ev = await answerEvidence(c.question, c.cards);
  blankOracle += ev.cards.filter((x) => !x.oracle).length;
  const concepts = ev.concepts.map((k) => ({ title: k.title, steps: k.steps, example: k.example.text, rules: k.rules }));
  routed += concepts.length > 0;
  const sets = { base: base(ev), concepts: { ...base(ev), concept_guides: concepts } };
  const flip = rnd() < 0.5;
  key[c.id] = flip ? { X: "concepts", Y: "base" } : { X: "base", Y: "concepts" };
  out.push({ id: c.id, X: sets[key[c.id].X], Y: sets[key[c.id].Y] });
}
saveCache();
writeFileSync(new URL(`results/milestone_${set}.jsonl`, import.meta.url), out.map((o) => JSON.stringify(o)).join("\n") + "\n");
writeFileSync(new URL(`results/milestone_${set}_key.json`, import.meta.url), JSON.stringify(key));
console.log(`wrote ${out.length} cases; a concept guide was routed on ${routed}; cards with blank Oracle text: ${blankOracle}`);
