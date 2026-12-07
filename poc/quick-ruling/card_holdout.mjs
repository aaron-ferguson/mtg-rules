// Blind card-interaction holdout: prints aggregates only (by difficulty) and writes the evidence the app would show
// to results/card_evidence_holdout.jsonl for an independent grader. Does not print questions or answers.
// Two modes: "free text" (cards detected from the question, as a player would type it) and "cards given"
// (cards picked explicitly, as in a scenario builder).
import { readFileSync, writeFileSync } from "node:fs";
import { answerEvidence, detectCards, saveCache } from "./card_engine.mjs";
const rulesText = new Map(readFileSync(new URL("../../index/rules.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean)
  .map((l) => JSON.parse(l)).map((r) => [r.id, r.text]));
const cases = readFileSync(new URL("data/holdout/card_cases.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const near = (hit, cite) => hit === cite || cite.startsWith(hit + ".") || hit.replace(/[a-z]$/, "") === cite.replace(/[a-z]$/, "");
const front = (n) => n.split(" // ")[0];
const agg = {};
const out = [];
for (const c of cases) {
  for (const mode of ["free", "given"]) {
    const ev = await answerEvidence(c.question, mode === "given" ? c.cards : []);
    const cites = (c.our_cites?.length ? c.our_cites : c.source_cites ?? []).map((x) => (x.startsWith("CR ") ? x : "CR " + x));
    for (const d of [c.difficulty, "all"]) {
      const a = (agg[`${mode}/${d}`] ??= { n: 0, any5: 0, frac10: 0, cited: 0, det: 0, nCards: 0 });
      a.n++;
      if (cites.length) {
        a.cited++;
        a.any5 += cites.some((x) => ev.rules.slice(0, 5).some((h) => near(h, x)));
        a.frac10 += cites.filter((x) => ev.rules.slice(0, 10).some((h) => near(h, x))).length / cites.length;
      }
      if (mode === "free") { a.nCards += c.cards.length; a.det += c.cards.filter((n) => detectCards(c.question).map(front).includes(front(n))).length; }
    }
    out.push({ id: c.id, mode, cards: ev.cards, rulings: ev.rulings.slice(0, 3),
      rules: ev.rules.slice(0, 5).map((id) => ({ id, text: rulesText.get(id) ?? rulesText.get("CR " + id) ?? "" })) });
  }
}
saveCache();
writeFileSync(new URL("results/card_evidence_holdout.jsonl", import.meta.url), out.map((o) => JSON.stringify(o)).join("\n") + "\n");
const pct = (x, n) => (n ? Math.round((100 * x) / n) + "%" : "n/a");
const lines = [`Card holdout (${cases.length} blind cases), ${new Date().toISOString().slice(0, 10)}`];
for (const [k, a] of Object.entries(agg).sort())
  lines.push(`${k.padEnd(14)} n=${String(a.n).padStart(2)}  >=1 cited rule in top5 ${pct(a.any5, a.cited).padStart(4)}  share cited in top10 ${pct(a.frac10, a.cited).padStart(4)}` +
    (k.startsWith("free") ? `  card names detected ${a.det}/${a.nCards}` : ""));
writeFileSync(new URL("results/card-holdout.txt", import.meta.url), lines.join("\n") + "\n");
console.log(lines.join("\n"));
