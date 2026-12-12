// Un-blinds the grader's X/Y verdicts for the milestone check and prints aggregates only.
// node milestone_score.mjs card_cases_v3
import { readFileSync, writeFileSync } from "node:fs";
const set = process.argv[2];
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const key = JSON.parse(read(`results/milestone_${set}_key.json`));
const grades = read(`results/milestone_${set}_grades.jsonl`).split("\n").filter(Boolean).map((l) => JSON.parse(l));
const cases = new Map(read(`data/holdout/${set}.jsonl`).split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((c) => [c.id, c]));
const ev = new Map(read(`results/milestone_${set}.jsonl`).split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((o) => [o.id, o]));
const agg = {};
const bump = (k, arm, v) => { const a = (agg[k] ??= { base: {}, concepts: {}, n: 0 }); a[arm][v] = (a[arm][v] ?? 0) + 1; };
const moves = { better: 0, worse: 0, same: 0 };
const rank = { NO: 0, PARTIAL: 1, YES: 2 };
for (const g of grades) {
  const k = key[g.id], c = cases.get(g.id);
  const routed = (ev.get(g.id)[k.X === "concepts" ? "X" : "Y"].concept_guides ?? []).length > 0;
  const v = { [k.X]: g.X, [k.Y]: g.Y };
  for (const group of ["all", c.difficulty, routed ? "guide routed" : "no guide routed"]) {
    agg[group] ??= { base: {}, concepts: {}, n: 0 };
    agg[group].n++;
    for (const arm of ["base", "concepts"]) bump(group, arm, v[arm]);
  }
  const d = rank[v.concepts] - rank[v.base];
  moves[d > 0 ? "better" : d < 0 ? "worse" : "same"]++;
}
const pct = (x, n) => `${Math.round((100 * (x ?? 0)) / n)}%`;
const lines = [`Milestone blind check on ${set} (${grades.length} graded), ${new Date().toISOString().slice(0, 10)}`];
for (const [g, a] of Object.entries(agg))
  for (const arm of ["base", "concepts"])
    lines.push(`${g.padEnd(16)} ${arm.padEnd(9)} n=${String(a.n).padStart(2)}  YES ${pct(a[arm].YES, a.n).padStart(4)}  PARTIAL ${pct(a[arm].PARTIAL, a.n).padStart(4)}  NO ${pct(a[arm].NO, a.n).padStart(4)}`);
lines.push(`per case, concepts vs base: better ${moves.better}, worse ${moves.worse}, same ${moves.same}`);
writeFileSync(new URL(`results/milestone-${set}.txt`, import.meta.url), lines.join("\n") + "\n");
console.log(lines.join("\n"));
