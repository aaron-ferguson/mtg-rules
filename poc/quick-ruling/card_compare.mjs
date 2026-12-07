// Blind before/after for card questions. For each case, two evidence sets in random order (X/Y) for a grader:
//   old: cards detected by the round-2 detector, own rulings top 3, rules top 5
//   new: cards after the confirmation step (the player confirms, picks from choices, adds missing ones), own
//        rulings top 3 + rulings from similar cards top 3, rules top 5
// Writes results/card_compare_<set>.jsonl (evidence) and results/card_compare_<set>_key.json (which is which).
// node card_compare.mjs data/holdout/card_cases_v2.jsonl
import { readFileSync, writeFileSync } from "node:fs";
import { answerEvidence, detectCards, saveCache } from "./card_engine.mjs";
import { similarRulings } from "./ruling_bank.mjs";
const file = process.argv[2];
const set = file.split("/").pop().replace(".jsonl", "");
const rulesText = new Map(readFileSync(new URL("../../index/rules.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.id, r.text]));
const cases = readFileSync(new URL(file, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pack = (ev, similar) => ({
  cards: ev.cards,
  rulings: ev.rulings.slice(0, 3).map((r) => ({ card: r.card, text: r.text })),
  similar_card_rulings: similar.map((r) => ({ card: r.card, text: r.text })),
  rules: ev.rules.slice(0, 5).map((id) => ({ id, text: rulesText.get(id) ?? "" })),
});
const out = [], key = {};
for (const c of cases) {
  const oldEv = await answerEvidence(c.question, detectCards(c.question).length ? [] : []);
  const newEv = await answerEvidence(c.question, c.cards);
  const sets = { old: pack(oldEv, []), new: pack(newEv, similarRulings(c.question, newEv.cards.map((x) => ({ ...x })), 3)) };
  const flip = rnd() < 0.5;
  key[c.id] = flip ? { X: "new", Y: "old" } : { X: "old", Y: "new" };
  out.push({ id: c.id, X: sets[key[c.id].X], Y: sets[key[c.id].Y] });
}
saveCache();
writeFileSync(new URL(`results/card_compare_${set}.jsonl`, import.meta.url), out.map((o) => JSON.stringify(o)).join("\n") + "\n");
writeFileSync(new URL(`results/card_compare_${set}_key.json`, import.meta.url), JSON.stringify(key));
console.log(`wrote ${out.length} cases`);
