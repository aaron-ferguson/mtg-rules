// Split the full card pull + official rulings into 64 shard files, keyed by a hash of the lower-case name (and each
// face name), so the page loads one small file per card it needs, the way the app would call an API.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
const W = "/tmp/claude-0/s/154070390493/scratchpad/web";
const Q = "/home/user/mtg-rules/poc/quick-ruling";
const N = 64;
export const shardOf = (name) => { let h = 0; for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % N; };
const rulings = new Map();
for (const l of readFileSync(`${Q}/data/scryfall/rulings.jsonl`, "utf8").split("\n")) if (l) { const r = JSON.parse(l); rulings.set(r.oracle_id, r.rulings.map((x) => ({ published_at: x.date, source: x.source, comment: x.text }))); }
const shards = Array.from({ length: N }, () => ({}));
let n = 0, withR = 0;
for (const f of readdirSync(`${W}/out`).filter((x) => x.endsWith(".json"))) {
  for (const c of JSON.parse(readFileSync(`${W}/out/${f}`, "utf8")).cards) {
    const card = { ...c, rulings: rulings.get(c.oracle_id) ?? [] };
    if (card.rulings.length) withR++;
    if (!card.card_faces) delete card.card_faces;
    for (const k of Object.keys(card)) if (card[k] == null) delete card[k];
    const keys = new Set([c.name.toLowerCase(), ...c.name.split(" // ").map((x) => x.toLowerCase())]);
    for (const k of keys) shards[shardOf(k)][k] = k === c.name.toLowerCase() ? card : { see: c.name };
    n++;
  }
}
mkdirSync(`${W}/site/cards`, { recursive: true });
let total = 0;
shards.forEach((s, i) => { const t = JSON.stringify(s); total += t.length; writeFileSync(`${W}/site/cards/${i}.json`, t); });
console.log(`cards ${n}, with rulings ${withR}, shard bytes ${(total / 1e6).toFixed(1)} MB`);
