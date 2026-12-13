// Pull every paper card (one print per Oracle card) in full from Scryfall search pages, trimmed to the fields the
// engine uses. Resumable: writes pages to out/page-N.json.
import { writeFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
const OUT = "/tmp/claude-0/s/154070390493/scratchpad/web/out";
mkdirSync(OUT, { recursive: true });
const H = { "User-Agent": "rules-poc/0.1", Accept: "application/json" };
const pick = (f) => ({ name: f.name, mana_cost: f.mana_cost, type_line: f.type_line, oracle_text: f.oracle_text, power: f.power, toughness: f.toughness, loyalty: f.loyalty, defense: f.defense });
let url = "https://api.scryfall.com/cards/search?q=" + encodeURIComponent("game:paper") + "&unique=cards&order=edhrec";
for (let n = 1; url; n++) {
  const f = `${OUT}/page-${n}.json`;
  if (existsSync(f)) { url = JSON.parse(readFileSync(f, "utf8")).next; continue; }
  let res;
  for (let t = 0; t < 5; t++) { res = await fetch(url, { headers: H }); if (res.ok) break; await new Promise((r) => setTimeout(r, 2000 * (t + 1))); }
  if (!res.ok) { console.error("failed", n, res.status); process.exit(1); }
  const j = await res.json();
  const cards = j.data.map((c) => ({ ...pick(c), oracle_id: c.oracle_id, keywords: c.keywords ?? [], rank: c.edhrec_rank ?? null, card_faces: c.card_faces?.map(pick) }));
  writeFileSync(f, JSON.stringify({ next: j.has_more ? j.next_page : null, cards }));
  if (n % 20 === 0) console.log("page", n, j.total_cards);
  url = j.has_more ? j.next_page : null;
  await new Promise((r) => setTimeout(r, 120));
}
console.log("done");
