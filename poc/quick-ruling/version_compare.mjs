// Blind before/after between two engine versions on one case file. Each case gets two evidence packs in random
// order (X/Y) for an independent grader: "old" from a copy of this folder at an earlier commit, "new" from here.
// Both packs include the concept guides each version routes. Cards are the confirmed cards.
// Writes results/compare_<set>.jsonl and results/compare_<set>_key.json; prints aggregates only.
// node version_compare.mjs <case file> <old engine folder>
// Make the old folder with: copy this folder next to it, then `git show <commit>:poc/quick-ruling/<f>` for the
// engine files (confirm.mjs card_engine.mjs helpers.json concepts.json concepts.mjs).
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import * as NEW from "./card_engine.mjs";
const [file, oldDir] = process.argv.slice(2);
const OLD = await import(pathToFileURL(resolve(oldDir, "card_engine.mjs")).href);
const set = file.split("/").pop().replace(".jsonl", "");
const rulesText = new Map(readFileSync(new URL("../../index/rules.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.id, r.text]));
const cases = readFileSync(new URL(file, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
let seed = 13;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pack = (ev) => ({
  cards: ev.cards,
  rulings: ev.rulings.slice(0, 3).map((r) => ({ card: r.card, text: r.text })),
  rules: ev.rules.slice(0, 5).map((id) => ({ id, text: rulesText.get(id) ?? "" })),
  concept_guides: (ev.concepts ?? []).map((k) => ({ title: k.title, steps: k.steps, example: k.example.text, rules: k.rules })),
});
const out = [], key = {};
let blank = 0, same = 0;
for (const c of cases) {
  const sets = { old: pack(await OLD.answerEvidence(c.question, c.cards)), new: pack(await NEW.answerEvidence(c.question, c.cards)) };
  blank += sets.new.cards.filter((x) => !x.oracle).length + sets.old.cards.filter((x) => !x.oracle).length;
  same += JSON.stringify(sets.old) === JSON.stringify(sets.new);
  const flip = rnd() < 0.5;
  key[c.id] = flip ? { X: "new", Y: "old" } : { X: "old", Y: "new" };
  out.push({ id: c.id, X: sets[key[c.id].X], Y: sets[key[c.id].Y] });
}
NEW.saveCache(); OLD.saveCache();
writeFileSync(new URL(`results/compare_${set}.jsonl`, import.meta.url), out.map((o) => JSON.stringify(o)).join("\n") + "\n");
writeFileSync(new URL(`results/compare_${set}_key.json`, import.meta.url), JSON.stringify(key));
console.log(`wrote ${out.length} cases; identical packs ${same}; cards with blank Oracle text ${blank}`);
