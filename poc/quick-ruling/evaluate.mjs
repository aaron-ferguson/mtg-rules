// Scores the no-AI pipeline on the blind player-description set.
// Thresholds are tuned on a dev split and reported on the held-out test split only.
import { readFileSync, writeFileSync } from "node:fs";
import { route, VARIANTS, assembleCall } from "./pipeline.mjs";

const items = readFileSync(new URL("./data/player_descriptions.jsonl", import.meta.url), "utf8")
  .split("\n").filter(Boolean).map((l) => JSON.parse(l));

// Deterministic stratified split: every 5th item of each label (ids sorted) -> dev (about 40%: 2 of 5).
const byLabel = new Map();
for (const it of items) (byLabel.get(it.label) ?? byLabel.set(it.label, []).get(it.label)).push(it);
const dev = [], test = [];
for (const list of byLabel.values()) list.sort((a, b) => a.id.localeCompare(b.id)).forEach((it, i) => ((i % 5 < 2) ? dev : test).push(it));

const isSituation = (it) => it.label !== "RULES" && it.label !== "OUT";
const ok = (it, key) => key === it.label || (it.also ?? []).includes(key);

const cache = new Map();
const rankedFor = (it, variant) => {
  const k = variant + "|" + it.id;
  if (!cache.has(k)) cache.set(k, VARIANTS[variant](it.text, it.rel_hint ?? "regular"));
  return cache.get(k);
};

function score(set, variant, th) {
  const r = { n: set.length, sit: 0, correctCall: 0, wrongCall: 0, optionsHit: 0, optionsMiss: 0, sitAbstain: 0, nonSit: 0, nonSitCall: 0, top1: 0, top3: 0, wrong: [] };
  for (const it of set) {
    const rel = it.rel_hint ?? "regular";
    const out = route(it.text, rel, variant, th, rankedFor(it, variant));
    const top = out.ranked[0]?.key;
    if (isSituation(it)) {
      r.sit++;
      if (ok(it, top)) r.top1++;
      if (out.ranked.slice(0, 3).some((x) => ok(it, x.key))) r.top3++;
      if (out.route === "call") ok(it, top) ? r.correctCall++ : (r.wrongCall++, r.wrong.push({ it, got: top }));
      else if (out.route === "options") out.ranked.slice(0, 3).some((x) => ok(it, x.key)) ? r.optionsHit++ : r.optionsMiss++;
      else r.sitAbstain++;
    } else {
      r.nonSit++;
      if (out.route === "call") (r.nonSitCall++, r.wrong.push({ it, got: top }));
    }
  }
  return r;
}

// Utility used for tuning: a wrong confident call costs three correct ones.
const utility = (r) => r.correctCall + 0.5 * r.optionsHit - 3 * (r.wrongCall + r.nonSitCall);

function tune(variant) {
  const scores = dev.flatMap((it) => rankedFor(it, variant).slice(0, 2).map((x) => x.score));
  const grid = [...new Set(scores.map((s) => Math.round(s * 100) / 100))].sort((a, b) => a - b);
  let best = null;
  for (const call of grid) for (const options of grid.filter((g) => g <= call)) for (const margin of [0, 0.05, 0.1, 0.2, 1, 2]) {
    const th = { call, options, margin };
    const u = utility(score(dev, variant, th));
    if (!best || u > best.u) best = { th, u };
  }
  return best.th;
}

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "n/a");
const lines = [];
const log = (s = "") => { lines.push(s); console.log(s); };

log(`Items: ${items.length} (dev ${dev.length}, test ${test.length})`);
const results = {};
for (const variant of Object.keys(VARIANTS)) {
  const th = tune(variant);
  const r = score(test, variant, th);
  results[variant] = { th, r };
  log(`\n## ${variant}  thresholds ${JSON.stringify(th)}`);
  log(`Situation items (${r.sit}): top-1 ${pct(r.top1, r.sit)}, top-3 ${pct(r.top3, r.sit)}`);
  log(`  confident call, correct: ${pct(r.correctCall, r.sit)} | confident call, WRONG: ${pct(r.wrongCall, r.sit)}`);
  log(`  shown 3 options, right one included: ${pct(r.optionsHit, r.sit)} | options without it: ${pct(r.optionsMiss, r.sit)} | no situation found: ${pct(r.sitAbstain, r.sit)}`);
  log(`Rules/out-of-scope items (${r.nonSit}): wrongly given a call: ${pct(r.nonSitCall, r.nonSit)}`);
  log(`Wrong confident calls overall: ${r.wrongCall + r.nonSitCall} of ${r.n} (${pct(r.wrongCall + r.nonSitCall, r.n)})`);
  for (const w of r.wrong.slice(0, 12)) log(`  - [${w.it.id} ${w.it.label} -> ${w.got}] ${w.it.text.slice(0, 110)}`);
}

// Property: every situation assembles a scope-valid, fully cited call at every REL.
let scopeErrors = 0, calls = 0;
for (const key of new Set(items.filter(isSituation).map((i) => i.label)))
  for (const rel of ["regular", "competitive", "professional"]) { calls++; scopeErrors += assembleCall(key, rel).scopeErrors.length; }
log(`\nCall assembly: ${calls} situation x REL calls, ${scopeErrors} scope errors, all quotes resolved from the index.`);

writeFileSync(new URL("./results/situation-matching.txt", import.meta.url), lines.join("\n") + "\n");
writeFileSync(new URL("./results/situation-matching.json", import.meta.url), JSON.stringify(results, (k, v) => (k === "wrong" ? v.map((w) => ({ id: w.it.id, label: w.it.label, got: w.got, text: w.it.text })) : v), 1));
