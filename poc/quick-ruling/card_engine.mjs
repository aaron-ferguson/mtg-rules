// Proof of concept (throwaway): answer evidence for card-interaction questions, without AI.
// 1. find the cards named in the question; 2. load Oracle text and official rulings (Scryfall, cached);
// 3. map card text and question words to CR rules with helpers.json; 4. rank official rulings and rules.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { data } from "./pipeline.mjs";
import { tokenize } from "../../mcp/dist/data.js";
import { matchConcepts, withQuotes } from "./concepts.mjs";

const here = (p) => new URL(p, import.meta.url);
const HELP = JSON.parse(readFileSync(here("./helpers.json"), "utf8"));
const compile = (list) =>
  list.map(([re, ids, w]) => {
    for (const id of ids) if (!data.byId.has(id)) throw new Error(`helpers.json cites missing rule ${id}`);
    return [new RegExp(re, "im"), ids, w];
  });
const ORACLE_HELP = compile(HELP.oracle);
const QUESTION_HELP = compile(HELP.question);

// ---- card detection -------------------------------------------------------
const COMMON = new Set("time opt shock island forest swamp mountain plains fog wish duress counterspell giant growth reach wrath memory clone fact or fiction vigilance flying silence negate disenchant naturalize unsummon persist annul divert pact lure guard who there what when where why how".split(" "));
const names = JSON.parse(readFileSync(here("./data/card_names.json"), "utf8")).data;
const nameIndex = new Map(); // lowercase phrase -> card name
for (const n of names) {
  const low = n.toLowerCase();
  nameIndex.set(low, n);
  for (const face of low.split(" // ")) nameIndex.set(face, n);
  const short = low.split(",")[0]; // "ragavan, nimble pilferer" -> "ragavan"
  if (short !== low && short.length >= 4 && !COMMON.has(short)) nameIndex.set(short, n);
  for (const face of low.split(" // ")) { const fs = face.split(",")[0]; if (fs !== face && fs.length >= 4) nameIndex.set(fs, n); }
}
const MAX_WORDS = 6;
export function detectCards(text, explicit = []) {
  if (explicit.length) return explicit;
  const raw = text.replace(/[’]/g, "'").replace(/'s\b/g, "").replace(/[^A-Za-z0-9',\-/ ]+/g, " ").split(/\s+/).filter(Boolean);
  const words = raw.map((w) => w.toLowerCase());
  const found = new Set();
  for (let i = 0; i < words.length; i++)
    for (let n = Math.min(MAX_WORDS, words.length - i); n >= 1; n--) {
      const phrase = words.slice(i, i + n).join(" ").replace(/[,']$/, "");
      const hit = nameIndex.get(phrase);
      if (!hit) continue;
      // a one-word name counts only when typed with a capital letter, mid-sentence, and not a common word
      if (n === 1 && (phrase.length < 4 || COMMON.has(phrase) || !/^[A-Z]/.test(raw[i]) || i === 0)) continue;
      found.add(hit.split(" // ")[0]);
      i += n - 1;
      break;
    }
  return [...found];
}

// ---- card data (Scryfall, cached on disk; the app would ship this as a pack) ----
const cachePath = here("./data/card_cache.json");
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, "utf8")) : {};
const HEADERS = { "User-Agent": "rules-poc/0.1", Accept: "application/json" };
const pause = () => new Promise((r) => setTimeout(r, 120));
// printed power/toughness, loyalty and defense (a card off the battlefield still has them: CR 208.3)
const stats = (f) => (f.power != null ? `\n${f.power}/${f.toughness}` : "") + (f.loyalty != null ? `\nLoyalty ${f.loyalty}` : "") + (f.defense != null ? `\nDefense ${f.defense}` : "");
export async function getCard(name) {
  if (cache[name] && (cache[name].v === 2 || cache[name].missing)) return cache[name];
  await pause();
  let res;
  for (let tries = 0; tries < 4; tries++) {
    res = await fetch(`https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name)}`, { headers: HEADERS });
    if (res.status !== 429 && res.status < 500) break;
    await new Promise((r) => setTimeout(r, 1000 * (tries + 1)));
  }
  if (res.status === 404) return (cache[name] = { name, oracle: "", rulings: [], missing: true });
  if (!res.ok) return { name, oracle: "", rulings: [], missing: true }; // transient: don't cache
  const j = await res.json();
  await pause();
  const rr = await fetch(j.rulings_uri, { headers: HEADERS });
  const rulings = rr.ok ? (await rr.json()).data.map((x) => ({ date: x.published_at, source: x.source, text: x.comment })) : [];
  const faces = j.card_faces ?? [j];
  cache[name] = {
    name: j.name,
    oracle: faces.map((f) => `${f.name} ${f.mana_cost ?? ""}\n${f.type_line}\n${f.oracle_text ?? ""}${stats(f.power ? f : j)}`).join("\n//\n"),
    v: 2,
    keywords: j.keywords ?? [],
    rulings,
  };
  return cache[name];
}
export const saveCache = () => writeFileSync(cachePath, JSON.stringify(cache));

// ---- ranking --------------------------------------------------------------
const overlap = (a, b) => {
  const bs = new Set(b);
  return [...new Set(a)].filter((t) => bs.has(t)).length;
};

export async function answerEvidence(question, explicitCards = []) {
  const cardNames = detectCards(question, explicitCards);
  const cards = [];
  for (const n of cardNames) cards.push(await getCard(n)); // sequential: Scryfall asks for 50-100 ms between requests
  const qTokens = tokenize(question);

  // rules suggested by helpers, weighted by where they came from
  const suggested = new Map();
  const suggest = (ids, w) => ids.forEach((id) => suggested.set(id, (suggested.get(id) ?? 0) + w));
  for (const [re, ids, w] of QUESTION_HELP) if (re.test(question)) suggest(ids, w ?? 3);
  for (const c of cards) for (const [re, ids, w] of ORACLE_HELP) if (re.test(c.oracle)) suggest(ids, w ?? 1.5);
  // two or more cards whose effects meet in the layer system: the layer rules and timestamps
  const kinds = (o) => ({
    setPT: /\b(base power and toughness|has base power|power and toughness (are each|is) )|\bis an? \d+\/\d+\b|\bare \d+\/\d+\b/i.test(o),
    modPT: /\bget[s]? [+-]\d+\/[+-]\d+|\+1\/\+1 counter/i.test(o),
    abil: /\b(loses? all abilities|gains?|ha(s|ve) (flying|indestructible|trample|haste|hexproof|deathtouch|lifelink|vigilance))\b/i.test(o),
    type: /\b(is|are|becomes?) (an? )?(artifact|creature|land|enchantment)\b|\bin addition to (its|their) other types\b/i.test(o),
  });
  const ks = cards.map((c) => kinds(c.oracle));
  const two = (k) => ks.filter((x) => x[k]).length >= 1 && cards.length >= 2;
  if (cards.length >= 2 && ks.filter((x) => x.setPT || x.modPT || x.abil || x.type).length >= 2) {
    suggest(["CR 613.1", "CR 613.7"], 6);
    if (two("setPT")) suggest(["CR 613.4b", "CR 613.4c"], 6);
    if (ks.some((x) => x.abil)) suggest(["CR 613.1f"], 5);
    if (ks.some((x) => x.type)) suggest(["CR 613.1d"], 5);
  }
  // two or more cards that replace events: the replacement-interaction rules (one chance each; who orders)
  if (cards.filter((c) => /\binstead\b|\bif .{0,80} would\b|\benters? (the battlefield )?(tapped|untapped|with)\b|\btwice that many\b/i.test(c.oracle)).length >= 2) suggest(["CR 614.5", "CR 616.1"], 6);
  for (const c of cards)
    for (const k of c.keywords ?? []) {
      const kw = data.keyword(k);
      if (kw) suggest([kw[1].id], 2);
    }

  // rule search over question + the cards' own words, then blend with the helper suggestions
  const searchText = question + " " + cards.map((c) => c.oracle.replace(/\{[^}]+\}/g, " ")).join(" ");
  const hits = data.search(searchText, { doc: "CR", limit: 40 });
  const ruleScore = new Map();
  const top = hits[0]?.score || 1;
  hits.forEach((h) => ruleScore.set(h.record.id, (h.score / top) * 4));
  for (const [id, w] of suggested) ruleScore.set(id, (ruleScore.get(id) ?? 0) + w + overlap(qTokens, tokenize(data.byId.get(id)?.text ?? "")) * 0.3);
  const rules = [...ruleScore].sort((a, b) => b[1] - a[1]).map(([id]) => id);

  // official rulings: overlap with the question, plus mentions of the other cards in the question
  const others = (c) => cards.filter((x) => x !== c).flatMap((x) => tokenize(x.name));
  const rulings = cards
    .flatMap((c) => c.rulings.map((r) => ({ card: c.name, ...r, score: overlap(qTokens, tokenize(r.text)) + 2 * overlap(others(c), tokenize(r.text)) })))
    .sort((a, b) => b.score - a.score);

  // curated rules concepts (concepts.json) that fit the question and these cards, at most 2
  const concepts = matchConcepts(question, cards).slice(0, 2).map(withQuotes);
  return { cards: cards.map((c) => ({ name: c.name, oracle: c.oracle })), rulings, rules, concepts };
}
