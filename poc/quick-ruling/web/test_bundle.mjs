// Runs the browser bundle in node the way the page does: files preloaded into __VFS, Scryfall calls served from shards.
import { readFileSync } from "node:fs";
const W = "/tmp/claude-0/s/154070390493/scratchpad/web/site";
const FILES = ["rules.jsonl", "files.json", "glossary.json", "keywords.json", "aliases.json", "infractions.json", "bridges.json", "versions.json", "xrefs.json", "id_moves.json", "ipg_adjustments.json",
  "card_names.json", "common_en.json", "subtypes.json", "card_rank.json", "nicknames.json", "helpers.json", "concepts.json", "lexicon.json"];
globalThis.__VFS = Object.fromEntries(FILES.map((f) => [f, readFileSync(`${W}/data/${f}`, "utf8")]));
const shardOf = (name) => { let h = 0; for (const ch of name.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 64; };
const card = (n) => { const sh = JSON.parse(readFileSync(`${W}/cards/${shardOf(n)}.json`, "utf8")); const c = sh[n.toLowerCase()]; return c?.see ? card(c.see) : c; };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
globalThis.fetch = async (u) => {
  const p = new URL(String(u));
  if (p.pathname === "/cards/named" && p.searchParams.get("exact")) { const c = card(p.searchParams.get("exact")); return c ? json({ ...c, rulings_uri: "https://api.scryfall.com/local-rulings/" + encodeURIComponent(c.name) }) : json({}, 404); }
  if (p.pathname.startsWith("/local-rulings/")) return json({ data: card(decodeURIComponent(p.pathname.slice(15)))?.rulings ?? [] });
  return json({}, 404);
};
const E = await import(`${W}/engine.js`);
for (const q of ["I have Doubling Season and Hardened Scales. My creature would get one +1/+1 counter. How many does it get?",
  "My Clone copies a creature with three +1/+1 counters on it. Does my Clone get the counters?",
  "My opponent forgot their upkeep trigger and we are already in combat"]) {
  const f = await E.findCards(q, { useApi: false });
  const ev = await E.answerEvidence(q, f.cards.map((c) => c.name));
  const s = E.situations(q, f.cards.length);
  console.log(q.slice(0, 50), "|", f.cards.map((c) => c.name), "| rulings", ev.rulings.length, "| rules", ev.rules.slice(0, 5).join(","), "| guides", ev.concepts.map((g) => g.key), "| sit", s.route, s.key ?? "");
  console.log("   oracle:", ev.cards[0]?.oracle.replace(/\n/g, " / ").slice(0, 160));
  if (s.route === "call") console.log("   call:", E.assembleCall(s.key, "regular").text.split("\n").slice(0, 2).join(" | ").slice(0, 200));
}
