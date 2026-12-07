// Ruling transfer: official Scryfall rulings from OTHER cards that work the same way, the way a judge explains
// with a better-known card. Research-side data (data/scryfall/, pulled slowly by fetch_scryfall.mjs); in the app
// this would be a server lookup or a small curated pack, not a download.
// similarRulings(question, cards) -> [{ card, text, score }]
import { readFileSync, existsSync } from "node:fs";
import { tokenize } from "../../mcp/dist/data.js";

const here = (p) => new URL(p, import.meta.url);
const HELP = JSON.parse(readFileSync(here("./helpers.json"), "utf8"));
const TAGS = HELP.oracle.map(([re], i) => [new RegExp(re, "im"), i]);
const tagsOf = (oracle, keywords = []) => new Set([...TAGS.filter(([re]) => re.test(oracle)).map(([, i]) => "o" + i), ...keywords.map((k) => "k:" + k.toLowerCase())]);

const lines = (f) => (existsSync(here(f)) ? readFileSync(here(f), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const cardInfo = new Map();
let rank = 0;
for (const c of lines("./data/scryfall/cards.jsonl")) if (!cardInfo.has(c.oracle_id)) cardInfo.set(c.oracle_id, { ...c, order: rank++ });

// one document per distinct ruling text, credited to the most-played card that has it
const docs = [], seen = new Map();
for (const r of lines("./data/scryfall/rulings.jsonl")) {
  const info = cardInfo.get(r.oracle_id);
  if (!info) continue;
  const tags = tagsOf(info.oracle, info.keywords);
  for (const x of r.rulings) {
    const prev = seen.get(x.text);
    if (prev) { for (const t of tags) prev.tags.add(t); continue; }
    const d = { card: r.name, order: info.order, text: x.text, toks: tokenize(x.text), tags: new Set(tags) };
    seen.set(x.text, d);
    docs.push(d);
  }
}
// BM25
const df = new Map();
for (const d of docs) for (const t of new Set(d.toks)) df.set(t, (df.get(t) ?? 0) + 1);
const avg = docs.reduce((s, d) => s + d.toks.length, 0) / Math.max(1, docs.length);
const idf = (t) => Math.log(1 + (docs.length - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));
function bm25(q, d) {
  let s = 0;
  const tf = new Map();
  for (const t of d.toks) tf.set(t, (tf.get(t) ?? 0) + 1);
  for (const t of new Set(q)) {
    const f = tf.get(t);
    if (f) s += idf(t) * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (d.toks.length / avg))));
  }
  return s;
}
export const bankSize = () => docs.length;

export function similarRulings(question, cards, limit = 3) {
  if (!docs.length) return [];
  const q = tokenize(question);
  const names = new Set(cards.map((c) => c.name));
  const want = new Set(cards.flatMap((c) => [...tagsOf(c.oracle ?? "", c.keywords ?? [])]));
  // the question's own words, minus the card names, carry the mechanic ("dies", "copy", "counter")
  const nameToks = new Set(cards.flatMap((c) => tokenize(c.name)));
  const qm = q.filter((t) => !nameToks.has(t));
  const scored = [];
  for (const d of docs) {
    if (names.has(d.card)) continue;
    const b = bm25(qm, d);
    if (b < 4) continue;
    const shared = want.size ? [...d.tags].filter((t) => want.has(t)).length : 0;
    scored.push({ card: d.card, text: d.text, score: b * (1 + 0.5 * Math.min(shared, 3)) - d.order / 20000 });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
