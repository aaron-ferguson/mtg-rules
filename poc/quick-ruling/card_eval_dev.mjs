// Dev check on validation/cases.jsonl (20 cases, already seen): cited-rule recall and card detection.
import { readFileSync } from "node:fs";
import { answerEvidence, detectCards, saveCache } from "./card_engine.mjs";
const file = process.argv[2] ?? "../../validation/cases.jsonl";
const cases = readFileSync(new URL(file, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const near = (hit, cite) => hit === cite || cite.startsWith(hit + ".") || hit.replace(/[a-z]$/, "") === cite.replace(/[a-z]$/, "");
let any5 = 0, frac5 = 0, frac10 = 0, detected = 0, nCards = 0;
for (const c of cases) {
  const auto = detectCards(c.question);
  nCards += c.cards.length; const front = (n) => n.split(" // ")[0];
  detected += c.cards.filter((n) => auto.map(front).includes(front(n))).length;
  const ev = await answerEvidence(c.question, c.cards);
  const cites = c.our_cites?.length ? c.our_cites : c.source_cites;
  const got5 = cites.filter((x) => ev.rules.slice(0, 5).some((h) => near(h, x)));
  const got10 = cites.filter((x) => ev.rules.slice(0, 10).some((h) => near(h, x)));
  any5 += got5.length > 0; frac5 += got5.length / cites.length; frac10 += got10.length / cites.length;
  if (process.env.SHOW) console.log(`\n${c.id} ${got5.length}/${cites.length} @5  rules: ${ev.rules.slice(0, 5).join(", ")}\n  Q: ${c.question.slice(0, 160)}\n  top ruling: ${ev.rulings[0]?.card}: ${ev.rulings[0]?.text.slice(0, 200)}`);
}
saveCache();
const n = cases.length, p = (x) => Math.round((100 * x) / n) + "%";
console.log(`${n} cases. Card names detected from free text: ${detected}/${nCards}`);
console.log(`Top 5 rules: >=1 cited rule ${p(any5)}, share of cited rules ${p(frac5)}. Top 10 share ${p(frac10)}`);
