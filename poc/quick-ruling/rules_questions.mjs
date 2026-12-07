// Game-rules path: can plain search surface the rules a human expert cited, for card-interaction questions?
// Uses validation/cases.jsonl (outside rulings restated in our words; our_cites = rules we cited, verdict agree).
// Compares the question alone vs the question plus the named cards' Oracle text (what an offline card pack would add).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { data } from "./pipeline.mjs";

const cases = readFileSync(new URL("../../validation/cases.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const cachePath = new URL("./data/oracle_cache.json", import.meta.url);
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, "utf8")) : {};

async function oracle(name) {
  if (cache[name] !== undefined) return cache[name];
  await new Promise((r) => setTimeout(r, 120)); // Scryfall asks for 50-100 ms between requests
  const res = await fetch(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}`, { headers: { "User-Agent": "rules-poc/0.1", Accept: "application/json" } });
  const j = res.ok ? await res.json() : null;
  const faces = j?.card_faces ?? (j ? [j] : []);
  cache[name] = faces.map((f) => `${f.type_line ?? ""} ${f.oracle_text ?? ""}`).join(" ");
  return cache[name];
}

// a cited "CR 603.3d" counts as found if the hit is it, its parent rule, or a sibling subrule (same page in the app)
const near = (hit, cite) => hit === cite || cite.startsWith(hit + ".") || hit.replace(/[a-z]$/, "") === cite.replace(/[a-z]$/, "");

const K = 10;
const lines = [];
const log = (s = "") => { lines.push(s); console.log(s); };
let qOnly = { any: 0, frac: 0 }, withCards = { any: 0, frac: 0 };
for (const c of cases) {
  const cards = await Promise.all((c.cards ?? []).map(oracle));
  const runs = [[qOnly, c.question], [withCards, c.question + " " + cards.join(" ")]];
  const found = [];
  for (const [acc, q] of runs) {
    const hits = data.search(q, { rel: "any", limit: K, doc: "CR" }).map((h) => h.record.id);
    const got = c.our_cites.filter((cite) => hits.some((h) => near(h, cite)));
    acc.any += got.length > 0 ? 1 : 0;
    acc.frac += got.length / c.our_cites.length;
    found.push(`${got.length}/${c.our_cites.length}`);
  }
  log(`${c.id}: question only ${found[0]}, with card text ${found[1]}`);
}
const n = cases.length;
const pct = (x) => `${Math.round((100 * x) / n)}%`;
log(`\nTop-${K} CR hits, ${n} expert card questions:`);
log(`  question only:      at least one cited rule found ${pct(qOnly.any)}, share of cited rules found ${pct(qOnly.frac)}`);
log(`  plus card Oracle:   at least one cited rule found ${pct(withCards.any)}, share of cited rules found ${pct(withCards.frac)}`);
writeFileSync(cachePath, JSON.stringify(cache, null, 1));
writeFileSync(new URL("./results/rules-questions.txt", import.meta.url), lines.join("\n") + "\n");
