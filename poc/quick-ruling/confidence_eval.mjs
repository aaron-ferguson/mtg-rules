// Scores answer confidence against blind grades: precision of "high" (share graded YES; target >= 90%),
// false confidence (high but graded NO), and coverage (share of questions answered with "high").
// node confidence_eval.mjs <case file> <evidence file> <grades file> [--detail]
import { readFileSync } from "node:fs";
import { confidence, signals } from "./confidence.mjs";
const [cf, ef, gf, detail] = process.argv.slice(2);
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const cases = new Map(read(cf).map((c) => [c.id, c]));
const ev = new Map(read(ef).map((o) => [o.id, o]));
const t = { high: { YES: 0, PARTIAL: 0, NO: 0 }, low: { YES: 0, PARTIAL: 0, NO: 0 } };
for (const g of read(gf)) {
  const c = cases.get(g.id), pack = ev.get(g.id).X, grade = g.X;
  const k = confidence(c.question, pack);
  t[k.level][grade]++;
  if (detail) console.log(g.id.padEnd(18), grade.padEnd(7), k.level.padEnd(4), JSON.stringify(signals(c.question, pack)));
}
const n = (o) => o.YES + o.PARTIAL + o.NO;
const all = n(t.high) + n(t.low);
console.log(`high: ${n(t.high)} (YES ${t.high.YES}, PARTIAL ${t.high.PARTIAL}, NO ${t.high.NO}) precision ${n(t.high) ? Math.round((100 * t.high.YES) / n(t.high)) : "n/a"}%`);
console.log(`low:  ${n(t.low)} (YES ${t.low.YES}, PARTIAL ${t.low.PARTIAL}, NO ${t.low.NO})`);
console.log(`coverage (answered with high confidence): ${Math.round((100 * n(t.high)) / all)}%`);
