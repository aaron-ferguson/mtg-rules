// Scores card finding + confirmation on a case file (aggregates only). A simulated player confirms with one tap,
// removes each wrong card with one tap, and uses the card picker for each card we missed.
// node confirm_eval.mjs <file relative to this folder>
import { readFileSync, writeFileSync } from "node:fs";
import { findCards, saveFuzzy, apiCalls } from "./confirm.mjs";
import { detectCards } from "./card_engine.mjs";
const file = process.argv[2];
const cases = readFileSync(new URL(file, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const front = (n) => n.split(" // ")[0];
const names = JSON.parse(readFileSync(new URL("data/card_names.json", import.meta.url), "utf8")).data;
const faceToFront = new Map(names.flatMap((n) => n.split(" // ").map((f) => [f, n.split(" // ")[0]])));
const norm = (n) => faceToFront.get(n) ?? front(n);
const agg = { old: z(), api: z(), local: z() };
function z() { return { n: 0, exact: 0, cards: 0, hit: 0, extra: 0, picker: 0, how: {} }; }
for (const c of cases) {
  const gold = new Set(c.cards.map(norm));
  const asList = (r) => [...r.cards, ...r.choices.filter((alts) => alts.some((x) => gold.has(x))).map(() => ({ name: [...gold].find((g) => r.choices.some((alts) => alts.includes(g))), how: "choice" }))];
  const runs = { old: detectCards(c.question).map((name) => ({ name, how: "exact" })), local: asList(await findCards(c.question, { useApi: false })), api: asList(await findCards(c.question)) };
  for (const [k, got] of Object.entries(runs)) {
    const a = agg[k], f = new Set(got.map((x) => front(x.name)));
    a.n++; a.cards += gold.size;
    // a choice among cards sharing a short name costs one tap, like confirming
    const hit = [...gold].filter((g) => f.has(g)).length, extra = [...f].filter((x) => !gold.has(x)).length;
    a.hit += hit; a.extra += extra; a.picker += gold.size - hit;
    if (hit === gold.size && !extra) a.exact++;
    for (const x of got) if (gold.has(front(x.name))) a.how[x.how] = (a.how[x.how] ?? 0) + 1;
  }
}
saveFuzzy();
const pct = (x, n) => `${Math.round((100 * x) / n)}%`;
const lines = [`Card finding on ${file} (${cases.length} questions), ${new Date().toISOString().slice(0, 10)}`];
for (const [k, a] of Object.entries(agg))
  lines.push(`${k.padEnd(6)} exactly right ${pct(a.exact, a.n)} · cards found ${a.hit}/${a.cards} (${pct(a.hit, a.cards)}) · wrong cards shown ${a.extra} · picker needed for ${a.picker} cards · found by ${JSON.stringify(a.how)}`);
lines.push(`Scryfall fuzzy calls (uncached) this run: ${apiCalls()}`);
console.log(lines.join("\n"));
writeFileSync(new URL(`results/card-finding-${file.split("/").pop().replace(".jsonl", "")}.txt`, import.meta.url), lines.join("\n") + "\n");
