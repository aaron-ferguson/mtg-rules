// Round 3: "ask like a judge". Ranks situations with the lexicon plus a small naive Bayes text classifier
// (trained on our own labelled descriptions; runs locally, no per-use cost), then asks up to N follow-up questions,
// each the one that best splits the likely candidates (information gain over situation_facts.json).
//
//   node dialog.mjs            tune on train (dev 160 + v2 300, classifier cross-validated), report train
//   node dialog.mjs --holdout  also score situations_v3.jsonl once (aggregates only)
//
// The simulated player answers follow-ups: v3 items carry the writer's own answers (`facts`); train items, which
// have none, answer from their gold situation's profile (optimistic, used for tuning only).
import { readFileSync, writeFileSync } from "node:fs";
import { VARIANTS } from "./pipeline.mjs";
import { detectCards } from "./card_engine.mjs";

const load = (p) => readFileSync(new URL(p, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const FACTS = JSON.parse(readFileSync(new URL("./situation_facts.json", import.meta.url), "utf8"));
const CLASSES = Object.keys(FACTS.situations);
const QUESTIONS = Object.keys(FACTS.questions);
const RULES_Q = /\b(can|could|does|do|how|what happens|who.?s right|who is right|is it legal|respond|in response|on the stack|resolve|interact|work with|works with)\b/i;
const ERROR_WORDS = /\b(forgot|forget|missed|drew|late|illegal|cheat|judge|penalty|warning|marked|slow|stole|took|deck ?list|mulligan|mull|shuffl|concede|draw\b|prize|proxy|advice)/i;

// ---- naive Bayes over word uni/bigrams and character 4-grams ----
const feats = (t) => {
  const w = t.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
  const f = [...w, ...w.slice(1).map((x, i) => w[i] + "_" + x)];
  const s = " " + w.join(" ") + " ";
  for (let i = 0; i + 4 <= s.length; i++) f.push("#" + s.slice(i, i + 4));
  return f;
};
function trainNB(items) {
  const count = {}, total = {}, docs = {}, vocab = new Set();
  for (const it of items) {
    docs[it.label] = (docs[it.label] ?? 0) + 1;
    const c = (count[it.label] ??= {});
    for (const x of feats(it.text)) { c[x] = (c[x] ?? 0) + 1; total[it.label] = (total[it.label] ?? 0) + 1; vocab.add(x); }
  }
  const V = vocab.size, N = items.length;
  return (text) => {
    const f = feats(text).filter((x) => vocab.has(x));
    const out = {};
    for (const k of CLASSES) {
      const c = count[k] ?? {}, t = total[k] ?? 0;
      let lp = Math.log(((docs[k] ?? 0) + 1) / (N + CLASSES.length));
      for (const x of f) lp += Math.log(((c[x] ?? 0) + 0.1) / (t + 0.1 * V));
      out[k] = lp / Math.max(1, Math.sqrt(f.length)); // length-normalised so long rambles don't get extreme
    }
    return out;
  };
}

// ---- candidate distribution ----
const lexMemo = new Map(), nbMemo = new WeakMap();
function prior(text, nb, P) {
  if (!lexMemo.has(text)) {
    const cards = detectCards(text);
    lexMemo.set(text, { lex: Object.fromEntries(VARIANTS.lexicon(text).map((r) => [r.key, r.score])),
      looksRules: (cards.length > 0 || RULES_Q.test(text)) && !ERROR_WORDS.test(text) });
  }
  const { lex, looksRules } = lexMemo.get(text);
  let m0 = nb && nbMemo.get(nb);
  if (nb && !m0) nbMemo.set(nb, (m0 = new Map()));
  if (nb && !m0.has(text)) m0.set(text, nb(text));
  const nbs = nb ? m0.get(text) : {};
  const nbMax = nb ? Math.max(...Object.values(nbs)) : 0;
  const z = {};
  for (const k of CLASSES) {
    let s = P.a * (lex[k] ?? 0) + (nb ? P.b * (nbs[k] - nbMax) : 0);
    if (k === "RULES") s += looksRules ? P.rules : 0;
    z[k] = s;
  }
  const m = Math.max(...Object.values(z));
  const p = {};
  let sum = 0;
  for (const k of CLASSES) sum += p[k] = Math.exp(z[k] - m);
  for (const k of CLASSES) p[k] /= sum;
  const lexTop = Math.max(0, ...Object.values(lex));
  return { p, lexTop };
}

const consistent = (k, q, a) => {
  const prof = FACTS.situations[k];
  if (q === "topic") return !prof.topic || prof.topic.includes(a);
  return !prof[q] || prof[q] === a;
};
const entropy = (ps) => -ps.filter((x) => x > 0).reduce((s, x) => s + x * Math.log2(x), 0);
function bestQuestion(p, asked) {
  let best = null;
  const H = entropy(Object.values(p));
  for (const q of QUESTIONS) {
    if (asked.has(q)) continue;
    const answers = q === "topic" ? FACTS.topics : ["y", "n"];
    // probability of each answer = mass of candidates consistent with it (candidates that allow both split their mass)
    let exp = 0;
    for (const a of answers) {
      const w = {};
      for (const k of CLASSES) {
        const ok = answers.filter((b) => consistent(k, q, b));
        w[k] = ok.includes(a) ? p[k] / ok.length : 0;
      }
      const pa = Object.values(w).reduce((s, x) => s + x, 0);
      if (pa > 0) exp += pa * entropy(Object.values(w).map((x) => x / pa));
    }
    const gain = H - exp;
    if (!best || gain > best.gain) best = { q, gain };
  }
  return best;
}
const update = (p, q, a, miss) => {
  const n = {};
  let sum = 0;
  for (const k of CLASSES) sum += n[k] = p[k] * (consistent(k, q, a) ? 1 : miss);
  for (const k of CLASSES) n[k] /= sum;
  return n;
};
function oracle(it, q) {
  let v;
  if (it.facts) v = it.facts[q];
  else { const prof = FACTS.situations[it.label]; v = q === "topic" ? prof.topic?.[0] : prof[q]; }
  if (v === "yes") v = "y"; if (v === "no") v = "n";
  return v && v !== "unsure" ? v : null;
}

function run(it, nb, P, maxQ) {
  let { p, lexTop } = prior(it.text, nb, P);
  const asked = new Set();
  const top = () => Object.entries(p).sort((a, b) => b[1] - a[1]);
  const canCall = () => top()[0][1] >= P.callP && (lexTop >= P.callLex || asked.size > 0);
  for (let i = 0; i < maxQ && !canCall(); i++) {
    const b = bestQuestion(p, asked);
    if (!b || b.gain < P.minGain) break;
    asked.add(b.q);
    const a = oracle(it, b.q);
    if (a) p = update(p, b.q, a, P.miss);
  }
  const ranked = top();
  if (canCall() && ranked[0][0] !== "RULES" && ranked[0][0] !== "OUT") return { route: "call", key: ranked[0][0], ranked, asked: asked.size };
  return { route: "options", ranked: ranked.slice(0, 3).map((r) => r[0]), asked: asked.size };
}

const ok = (it, k) => k === it.label || (it.also ?? []).includes(k);
function grade(items, nbFor, P, maxQ) {
  const g = { n: items.length, success: 0, wrong: 0, questions: 0, byKind: {} };
  items.forEach((it, i) => {
    const kind = it.label === "RULES" ? "RULES" : it.label === "OUT" ? "OUT" : "situation";
    const k = (g.byKind[kind] ??= { n: 0, success: 0, wrong: 0, direct: 0 });
    const d = run(it, nbFor(i), P, maxQ);
    g.questions += d.asked;
    let s;
    if (d.route === "call") { k.direct++; s = kind === "situation" && ok(it, d.key); if (!s) { g.wrong++; k.wrong++; } }
    else s = kind === "OUT" ? true : d.ranked.some((x) => ok(it, x));
    k.n++; if (s) { k.success++; g.success++; }
  });
  return g;
}

const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;
const report = (name, g) => [`${name}: success ${g.success}/${g.n} = ${pct(g.success, g.n)}, wrong direct calls ${g.wrong} (${pct(g.wrong, g.n)}), avg follow-ups ${(g.questions / g.n).toFixed(2)}`,
  ...Object.entries(g.byKind).map(([k, v]) => `  ${k.padEnd(9)} ${v.success}/${v.n} = ${pct(v.success, v.n)}; direct calls ${v.direct}, wrong ${v.wrong}`)].join("\n");

// ---- train / tune ----
const train = [...load("./data/player_descriptions.jsonl"), ...load("./data/holdout/situations_v2.jsonl")];
const FOLDS = 5;
const foldNB = Array.from({ length: FOLDS }, (_, f) => trainNB(train.filter((_, i) => i % FOLDS !== f)));
const cvNB = (i) => foldNB[i % FOLDS];
const noNB = () => null;

const grid = [];
for (const a of [0.3, 0.5, 0.8]) for (const b of [0, 1, 2, 4]) for (const rules of [1, 2, 3]) for (const callP of [0.8, 0.9, 0.95])
  for (const callLex of [6, 9, 99]) for (const miss of [0.05, 0.2]) grid.push({ a, b, rules, callP, callLex, miss, minGain: 0.05 });
const tuneFor = (maxQ, useNB) => {
  let best = null;
  for (const P of grid) {
    if (!useNB && P.b) continue;
    if (useNB === "force" && !P.b) continue;
    const g = grade(train, useNB ? cvNB : noNB, P, maxQ);
    const v = g.success - 4 * g.wrong;
    if (!best || v > best.v) best = { P, g, v };
  }
  return best;
};
const configs = [["lexicon only, no follow-up", 0, false], ["lexicon + classifier, no follow-up", 0, true],
  ["lexicon + classifier, up to 1 follow-up", 1, true], ["lexicon + classifier, up to 2 follow-ups", 2, true],
  ["classifier required, up to 1 follow-up", 1, "force"], ["classifier required, up to 2 follow-ups", 2, "force"]];
const out = [`Round 3 dialog engine, ${new Date().toISOString().slice(0, 10)}. Train = dev 160 + v2 300 (classifier 5-fold cross-validated).`];
const tuned = configs.map(([name, q, useNB]) => ({ name, q, useNB, ...tuneFor(q, useNB) }));
for (const t of tuned) out.push(`\n[${t.name}] params ${JSON.stringify(t.P)}`, report("TRAIN (cross-validated)", t.g));
if (process.argv.includes("--holdout")) {
  const v3 = load("./data/holdout/situations_v3.jsonl");
  const full = trainNB(train);
  out.push(`\n=== HOLDOUT v3 (${v3.length}, never read; scored once) ===`);
  for (const t of tuned) out.push(report(t.name, grade(v3, t.useNB ? () => full : noNB, t.P, t.q)));
}
console.log(out.join("\n"));
writeFileSync(new URL("./results/dialog.txt", import.meta.url), out.join("\n") + "\n");
