// Round 3: find the cards a player means in free text, then confirm them ("Looking at: X, Y. Right?") before the
// ruling. The phone holds only the card-name list (+ a common-English word list); anything uncertain goes to
// Scryfall's fuzzy-name API, one call per candidate phrase, cached.
//
// Layers: 1 exact names, capitalised or not (short names like "Ragavan" too; a short name shared by several cards
// becomes a choice) · 2 nicknames.json · 3 Scryfall fuzzy lookup around rare words (misspellings, partial names)
// · 4 ambiguous nicknames are left for the player ("Which Jace?").
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const here = (p) => new URL(p, import.meta.url);
const COMMON = new Set(JSON.parse(readFileSync(here("./data/common_en.json"), "utf8")));
const SUBTYPES = JSON.parse(readFileSync(here("./data/subtypes.json"), "utf8")); // creature types etc. (added below, minus names)
for (const w of "judge trigger stack mana creature card cards spell token tokens counter counters damage life turn graveyard exile battlefield library hand deck combat attack block upkeep draw ability copy target cast flash land lands opponent player commander".split(" ")) COMMON.add(w);
// words used in the Comprehensive Rules count as everyday game English too (the app already ships the rules)
const RULEW = new Set(); // words the Comprehensive Rules use: game vocabulary, never a guess at a card
for (const l of readFileSync(here("../../index/rules.jsonl"), "utf8").split("\n")) if (l) for (const w of JSON.parse(l).text.match(/[A-Za-z]+/g) ?? []) { COMMON.add(w.toLowerCase()); if (w === w.toLowerCase()) RULEW.add(w); }
const isCommon = (w) => COMMON.has(w) || COMMON.has(w.replace(/(es|s|ed|ing)$/, "")) || COMMON.has(w.replace(/s$/, ""));
const NICK = Object.fromEntries(Object.entries(JSON.parse(readFileSync(here("./nicknames.json"), "utf8"))).filter(([k]) => !k.startsWith("_")));

// name index: full names and faces (exact), and short names before a comma (may be shared by several cards)
const full = new Map(), short = new Map();
for (const n of JSON.parse(readFileSync(here("./data/card_names.json"), "utf8")).data) {
  const front = n.split(" // ")[0];
  for (const face of n.split(" // ")) {
    const low = face.toLowerCase();
    full.set(low, front);
    if (low.includes(",")) full.set(low.replace(/,/g, ""), front); // "vorinclex, monstrous raider" typed as words
    const s = low.split(",")[0];
    if (s !== low) (short.get(s) ?? short.set(s, new Set()).get(s)).add(front);
  }
}
for (const w of SUBTYPES) COMMON.add(w);
// a short card name that is only "common" because it is a type in the rules (Kaito, Sorin) stays a name
const EN = new Set(JSON.parse(readFileSync(here("./data/common_en.json"), "utf8")));
const SUB = new Set(SUBTYPES);
for (const k of short.keys()) if (!k.includes(" ") && !EN.has(k) && SUB.has(k)) COMMON.delete(k);
// the most frequent English words: a lower-case "the ..." name made only of these ("the end") is a phrase, not a card
const TOP2K = new Set(JSON.parse(readFileSync(here("./data/common_en.json"), "utf8")).slice(0, 2000));
const TOP = new Set(JSON.parse(readFileSync(here("./data/common_en.json"), "utf8")).slice(0, 1500));
const MAX = 7;
// loose keys forgive punctuation, hyphens, apostrophes and a dropped "the"/"of"/comma: "cori steel cutter",
// "dawns truce", "leyline of void", "elspeth storm slayer"
const loose = (t) => t.toLowerCase().replace(/'s\b/g, "s").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w && w !== "the" && w !== "of" && w !== "a").join(" ");
const looseIdx = new Map();
for (const [low, front] of full) { const k = loose(low); if (k.includes(" ")) looseIdx.set(k, front); }
// acronyms of names with 3+ words, typed in capitals: "FOMO" = Fear of Missing Out
const acro = new Map();
for (const front of new Set(full.values())) {
  const ws = front.split(/[\s-]+/).filter(Boolean);
  if (ws.length >= 3) { const k = ws.map((w) => w[0].toUpperCase()).join(""); (acro.get(k) ?? acro.set(k, new Set()).get(k)).add(front); }
}
// distinctive words of card names ("krasis", "sheoldred") -> cards, for partial and misspelt names
const nameWords = new Map();
for (const front of new Set(full.values()))
  for (const w of front.toLowerCase().split(/[^a-z']+/)) {
    const x = w.replace(/'s$/, "");
    if (x.length >= 4 && !isCommon(x)) (nameWords.get(x) ?? nameWords.set(x, new Set()).get(x)).add(front);
  }
const wordList = [...nameWords.keys()];
// popularity order for choices: most-played first
const RANK = new Map(JSON.parse(readFileSync(here("./data/card_rank.json"), "utf8")).data.map((n, i) => [n, i]));
const byRank = (a) => [...a].sort((x, y) => (RANK.get(x) ?? 1e9) - (RANK.get(y) ?? 1e9));
// every word of every card name (for 2c), common English included
const nameWordsAll = new Map();
for (const front of new Set(full.values()))
  for (const w of new Set(front.toLowerCase().split(/[^a-z']+/).map((x) => x.replace(/'s$/, "")))) if (w.length >= 5) (nameWordsAll.get(w) ?? nameWordsAll.set(w, new Set()).get(w)).add(front);
function nameWordMatches(w) {
  if (nameWords.has(w)) return [w];
  if (w.length < 5) return [];
  const tol = w.length >= 8 ? 2 : 1;
  return wordList.filter((x) => Math.abs(x.length - w.length) <= tol && x[0] === w[0] && lev(w, x) <= tol);
}

const cachePath = here("./data/fuzzy_cache.json");
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, "utf8")) : {};
export const saveFuzzy = () => writeFileSync(cachePath, JSON.stringify(cache));
const HEADERS = { "User-Agent": "rules-poc/0.1", Accept: "application/json" };
let calls = 0;
export const apiCalls = () => calls;
async function fuzzy(phrase) {
  if (phrase in cache) return cache[phrase];
  calls++;
  await new Promise((r) => setTimeout(r, 120));
  const res = await fetch(`https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(phrase)}`, { headers: HEADERS });
  const j = res.ok ? await res.json() : null;
  return (cache[phrase] = j ? j.name.split(" // ")[0] : null);
}
// edit distance, to accept a fuzzy hit only when the rare word really looks like a word of the card's name
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const looksLike = (w, name) => name.toLowerCase().split(/[^a-z']+/).some((x) => x.length >= 3 && (lev(w, x) <= Math.max(1, Math.floor(x.length / 4)) || (w.length >= 4 && x.startsWith(w))));

export async function findCards(text, { useApi = true } = {}) {
  const toks = [...text.replace(/[’]/g, "'").matchAll(/[A-Za-z0-9][A-Za-z0-9'\-]*/g)];
  const raw = toks.map((m) => m[0].replace(/'$/, ""));
  // a capital letter means a name only mid-sentence (not after . ? ! or at the start)
  const sentenceStart = toks.map((m) => /(^|[.?!:]\s*)$/.test(text.slice(0, m.index).trimEnd() + (m.index ? " " : "")) || m.index === 0);
  const low = raw.map((w) => w.toLowerCase());
  const found = new Map(), choices = [], ask = [], used = new Set();
  const mark = (i, n) => { for (let k = i; k < i + n; k++) used.add(k); };
  // 1 exact names, longest first; possessive "'s" kept for names like Maze's End, else stripped
  for (let i = 0; i < low.length; i++) {
    for (let n = Math.min(MAX, low.length - i); n >= 1; n--) {
      const seg = low.slice(i, i + n);
      const variants = [seg.join(" "), seg.map((w, k) => (k === n - 1 ? w.replace(/'s$/, "") : w)).join(" ")];
      let hit = null, alts = null, viaShort = false;
      for (const ph of variants) {
        const p = ph.replace(/,$/, "");
        if (full.has(p)) { hit = full.get(p); break; }
        if (short.has(p)) { viaShort = true; const s = [...new Set([...short.get(p), ...(!p.includes(" ") && nameWordsAll.get(p)?.size <= 8 ? nameWordsAll.get(p) : [])])]; if (s.length === 1) hit = s[0]; else alts = s; break; }
      }
      if (!hit && !alts) continue;
      if (n > 1 && seg[0] === "the" && seg.every((w) => TOP.has(w.replace(/'s$/, ""))) && !raw.slice(i, i + n).some((w, k) => /^[A-Z]/.test(w) && !sentenceStart[i + k])) continue;
      if (n === 1) {
        const w = variants[1];
        const capitalisedMid = !sentenceStart[i] && /^[A-Z]/.test(raw[i]);
        if (w.length < 3 || (isCommon(w) && (!capitalisedMid || viaShort))) continue;
        if ([...found.keys()].some((f) => f.toLowerCase().split(/[^a-z']+/).includes(w))) { mark(i, 1); break; } // "the Lance" = Dragoon's Lance
      }
      if (hit) found.set(hit, "exact"); else choices.push(alts);
      mark(i, n);
      i += n - 1;
      break;
    }
  }
  // 1b loose multi-word names
  for (let i = 0; i < low.length; i++) {
    if (used.has(i)) continue;
    for (let n = Math.min(MAX, low.length - i); n >= 2; n--) {
      if ([...Array(n).keys()].some((k) => used.has(i + k))) continue;
      if (low[i] === "the" && low.slice(i, i + n).every((w) => TOP.has(w.replace(/'s$/, ""))) && !raw.slice(i, i + n).some((w, k) => /^[A-Z]/.test(w) && !sentenceStart[i + k])) continue;
      const hit = looseIdx.get(loose(low.slice(i, i + n).join(" ")));
      if (hit) { if (!found.has(hit)) found.set(hit, "loose"); mark(i, n); i += n - 1; break; }
    }
  }
  // 1c acronyms in capitals
  raw.forEach((w, i) => {
    if (used.has(i) || !/^[A-Z]{3,6}$/.test(w) || !acro.has(w)) return;
    const c = [...acro.get(w)];
    if (c.length === 1) found.set(c[0], "acronym"); else if (c.length <= 6) choices.push(c);
    mark(i, 1);
  });
  // 2 nicknames (multi-word first) in words not already part of a card name; everyday words must be capitalised
  for (let i = 0; i < low.length; i++) {
    if (used.has(i)) continue;
    for (const n of [3, 2, 1]) {
      if (i + n > low.length) continue;
      const ph = low.slice(i, i + n).join(" ").replace(/'s$/, "");
      if (!(ph in NICK)) continue;
      if (n === 1 && isCommon(ph) && !(!sentenceStart[i] && /^[A-Z]/.test(raw[i]))) continue;
      if (NICK[ph]) { if (!found.has(NICK[ph])) found.set(NICK[ph], "nickname"); } else ask.push(ph);
      mark(i, n);
      break;
    }
  }
  // 2b recall over precision (owner, 2026-12-12: the player removes a wrong card with one tap, a missed card costs a
  //    search): a lower-case word that is a whole card name or a short name ("hugs", "fortune", "judith"), is not
  //    game vocabulary and is not among the most frequent English words becomes a candidate
  for (let i = 0; i < low.length; i++) {
    const w = low[i].replace(/'s$/, "").replace(/'$/, "");
    if (used.has(i) || w.length < 4 || RULEW.has(w) || TOP2K.has(w) || SUB.has(w)) continue;
    for (const x of [w, w.replace(/s$/, "")]) {
      const hit = full.get(x) ?? (short.has(x) && short.get(x).size === 1 ? [...short.get(x)][0] : null);
      if (hit) { if (!found.has(hit)) found.set(hit, "maybe"); mark(i, 1); break; }
      if (short.has(x) && short.get(x).size <= 6) { choices.push([...short.get(x)]); mark(i, 1); break; }
    }
  }
  // 2c recall: a lower-case word that is one word of a few card names ("nemesis", "chancellor", "sheoldred") and is
  //    not game vocabulary or very frequent English: the 6 most-played of those cards become a choice
  for (let i = 0; i < low.length; i++) {
    const w = low[i].replace(/'s$/, "").replace(/'$/, "");
    if (used.has(i) || w.length < 5 || RULEW.has(w) || TOP2K.has(w) || SUB.has(w)) continue;
    const c = [...(nameWordsAll.get(w) ?? nameWordsAll.get(w.replace(/s$/, "")) ?? [])];
    if (!c.length || c.length > 40) continue;
    if (c.some((n) => found.has(n))) { mark(i, 1); continue; }
    if (c.length === 1) found.set(c[0], "maybe"); else choices.push(byRank(c).slice(0, 6));
    mark(i, 1);
  }
  // 3 rare words that are (nearly) a word of some card names: pick the card whose other words also appear;
  //   several equally good -> a choice for the player (up to 6)
  const textWords = new Set(low.map((w) => w.replace(/'s$/, "")));
  for (let i = 0; i < low.length; i++) {
    const w = low[i].replace(/'s$/, "");
    if (used.has(i) || isCommon(w) || w.length < 4 || /\d/.test(w)) continue;
    const cands = new Set(nameWordMatches(w).flatMap((x) => [...nameWords.get(x)]));
    if (!cands.size) continue;
    const score = (n) => n.toLowerCase().split(/[^a-z']+/).filter((x) => x.length >= 3 && [...textWords].some((t) => t === x || (t.length >= 5 && lev(t, x) <= 1))).length;
    const ranked = [...cands].map((n) => [n, score(n)]).sort((a, b) => b[1] - a[1]);
    const best = ranked.filter((r) => r[1] === ranked[0][1]).map((r) => r[0]);
    if (best.length === 1) { if (!found.has(best[0])) found.set(best[0], "name word"); mark(i, 1); }
    else if (best.length <= 6) { choices.push(best); mark(i, 1); }
  }
  // 4 rare words not explained yet: Scryfall's fuzzy matcher on the word with its neighbours
  if (useApi)
    for (let i = 0; i < low.length; i++) {
      const w = low[i].replace(/'s$/, "");
      if (used.has(i) || isCommon(w) || w.length < 4 || /\d/.test(w)) continue;
      if ([...found.keys()].some((f) => f.toLowerCase().split(/[^a-z']+/).includes(w))) continue;
      const tries = [[i - 1, i + 2], [i, i + 2], [i - 1, i + 1], [i, i + 1]].filter(([a, b]) => a >= 0 && b <= low.length);
      for (const [a, b] of tries) {
        const hit = await fuzzy(low.slice(a, b).join(" "));
        if (hit && looksLike(w, hit)) { if (!found.has(hit)) found.set(hit, "fuzzy"); mark(a, b - a); break; }
      }
    }
  // 5 descriptions ("the lynx that stops prevention", "my 2 drop goblin with mobilize"): Scryfall search by type,
  //    mana value and rules words, most-played first; the top 3 become a choice
  if (useApi) for (const { alts, head } of descriptionQueries(text)) for (const q of alts) {
    const hits = await search(q);
    const fresh = hits.filter((h) => !found.has(h)).slice(0, 3);
    if (!fresh.length) continue;
    choices.push(fresh);
    // "the lynx that …" describes a card; drop a one-word card hit on the head word itself (the card "Lynx")
    for (const [n, how] of found) if (how === "exact" && !n.includes(" ") && head.split(/\s+/).includes(n.toLowerCase())) found.delete(n);
    break;
  }
  // a second, shorter mention of a card already found ("the Brute" after Inescapable Brute, "Inferno" after
  // Calamity, Galloping Inferno) is that card, not another one
  const words = (n) => n.toLowerCase().split(/[^a-z']+/).filter((w) => w.length >= 3 && w !== "the");
  for (const [n] of found) {
    const ws = words(n);
    if (ws.length && [...found.keys()].some((m) => m !== n && words(m).length > ws.length && ws.every((w) => words(m).includes(w)))) found.delete(n);
  }
  return { cards: [...found].map(([name, how]) => ({ name, how })), choices: choices.map(byRank), ask };
}

const TYPES = new Set(["creature", "land", "artifact", "enchantment", "planeswalker", "instant", "sorcery", "equipment", "aura", "saga", "vehicle"]);
const STOP = new Set("that which with the my his her their your a an one guy thing card who and or of to in on it its is does do can when for from".split(" "));
function descriptionQueries(text) {
  const out = [];
  const re = /\b(?:the|my|his|her|their|your|a|an|that)\s+((?:\d\s*(?:mana|drop|cmc|mv)\s+)?(?:[a-z'-]+\s+){0,2}?[a-z'-]+)\s+(?:that|which|with|who)\s+((?:[a-z0-9/+'-]+\s*){1,8})/gi;
  for (const m of text.matchAll(re)) {
    const head = m[1].toLowerCase(), clause = m[2].toLowerCase();
    const hw = head.split(/\s+/).map((w) => w.replace(/s$/, ""));
    const t = hw.filter((w) => SUBTYPES.includes(w) || TYPES.has(w));
    const mv = /(\d)\s*(?:mana|drop|cmc|mv)/.exec(head + " " + clause)?.[1];
    // a head noun that isn't a type ("lynx", "camera") is searched as a word of the card's name
    const noun = hw.filter((w) => !t.includes(w) && !STOP.has(w) && !/\d|mana|drop|cmc/.test(w) && w.length >= 3 && !EN_TOP.has(w)).pop();
    const hasSubtype = t.some((x) => !TYPES.has(x));
    const words = clause.split(/[^a-z]+/).filter((w) => w.length >= 4 && !STOP.has(w) && !EN_TOP.has(w));
    const o = words.slice(0, 2).map((w) => w.slice(0, Math.max(5, w.length - 3)));
    if (!hasSubtype && !mv && !(noun && o.length)) continue;
    const base = [...t.map((x) => `t:${x}`), noun ? `name:${noun}` : "", mv ? `mv=${mv}` : ""].filter(Boolean);
    const alts = [[...base, ...o.map((x) => `o:${x}`)].join(" "), ...o.map((x) => [...base, `o:${x}`].join(" "))];
    out.push({ alts: [...new Set(alts)], head });
  }
  return out;
}
const EN_TOP = new Set(JSON.parse(readFileSync(here("./data/common_en.json"), "utf8")).slice(0, 300));
async function search(q) {
  const key = "search:" + q;
  if (key in cache) return cache[key];
  calls++;
  await new Promise((r) => setTimeout(r, 120));
  const res = await fetch(`https://api.scryfall.com/cards/search?order=edhrec&q=${encodeURIComponent(q + " game:paper")}`, { headers: HEADERS });
  const j = res.ok ? await res.json() : null;
  return (cache[key] = j ? j.data.slice(0, 3).map((c) => c.name.split(" // ")[0]) : []);
}
