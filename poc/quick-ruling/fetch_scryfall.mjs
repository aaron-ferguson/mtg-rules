// Slow, resumable pull of Scryfall card data and official rulings (the bulk host is blocked here).
// Phase 1: page the search API for every paper card (one printing per card), most-played (EDHREC rank) first.
// Phase 2: fetch each card's rulings. Appends to JSONL files, so it can stop and resume at any point.
// Run: node fetch_scryfall.mjs [maxRulingRequests]
import { appendFileSync, existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
const dir = new URL("data/scryfall/", import.meta.url);
mkdirSync(dir, { recursive: true });
const f = (n) => new URL(n, dir);
const HEADERS = { "User-Agent": "rules-poc/0.1", Accept: "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let t = 0; t < 5; t++) {
    const res = await fetch(url, { headers: HEADERS });
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    await sleep(2000 * (t + 1));
  }
  throw new Error("failed " + url);
}
const readLines = (n) => (existsSync(f(n)) ? readFileSync(f(n), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const state = existsSync(f("state.json")) ? JSON.parse(readFileSync(f("state.json"))) : {};
const save = () => writeFileSync(f("state.json"), JSON.stringify(state));

// Phase 1: cards
if (!state.cardsDone) {
  let url = state.next ?? "https://api.scryfall.com/cards/search?q=game%3Apaper&unique=cards&order=edhrec";
  while (url) {
    const page = await get(url);
    const rows = page.data.map((c) => {
      const faces = c.card_faces ?? [c];
      return { id: c.id, oracle_id: c.oracle_id ?? faces[0].oracle_id, name: c.name, type: c.type_line, rank: c.edhrec_rank ?? null,
        keywords: c.keywords ?? [], oracle: faces.map((x) => x.oracle_text ?? "").join("\n//\n") };
    });
    appendFileSync(f("cards.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
    url = page.has_more ? page.next_page : null;
    state.next = url; save();
    await sleep(150);
  }
  state.cardsDone = true; save();
  console.log("cards done");
}

// Phase 2: rulings, most-played first, one request per card
const max = Number(process.argv[2] ?? Infinity);
const done = new Set(readLines("rulings.jsonl").map((r) => r.oracle_id));
let n = 0;
for (const c of readLines("cards.jsonl")) {
  if (done.has(c.oracle_id) || n >= max) continue;
  const j = await get(`https://api.scryfall.com/cards/${c.id}/rulings`);
  const rulings = (j?.data ?? []).map((r) => ({ date: r.published_at, source: r.source, text: r.comment }));
  appendFileSync(f("rulings.jsonl"), JSON.stringify({ oracle_id: c.oracle_id, name: c.name, rulings }) + "\n");
  done.add(c.oracle_id); n++;
  if (n % 500 === 0) console.log(`${done.size} cards with rulings fetched`);
  await sleep(120);
}
console.log(`done: ${done.size} cards' rulings`);
