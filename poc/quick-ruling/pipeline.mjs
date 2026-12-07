// Proof of concept (throwaway): free text -> proposed call, with no AI.
// Reuses the MCP server's rules engine (mcp/dist). Build it first: `make mcp`.
import { RulesData } from "../../mcp/dist/data.js";
import { consequenceBlock, checkScope } from "../../mcp/dist/tools.js";

export const data = new RulesData();

const RULE_ID = /\b(?:(cr|mtr|ipg)\s*)?(\d{3}\.\d+[a-z]?|\d{1,2}\.\d{1,2})\b/i;

// Variant A: the curated situation matcher already in the MCP (aliases + word overlap).
function scoreByAliases(text) {
  return data.matchSituations(text, data.situations.length).map((m) => ({ key: m.situation.key, score: m.score }));
}

// Variant B: BM25 rule search, then each hit votes for the situations that cite it.
function scoreBySearch(text, rel) {
  const hits = data.search(text, { rel, limit: 10 });
  const votes = new Map();
  hits.forEach((h, rank) => {
    for (const s of data.situations) {
      const ids = [...s.regular, ...s.competitive, ...s.mtr, ...s.cr];
      const cites = ids.some((id) => h.record.id === id || h.record.id.startsWith(id + ".") || h.record.id.startsWith(id + " ") || (/^CR \d{3}$/.test(id) && h.record.id.startsWith(id)));
      if (cites) votes.set(s.key, (votes.get(s.key) ?? 0) + h.score / (rank + 1));
    }
  });
  return [...votes].map(([key, score]) => ({ key, score })).sort((a, b) => b.score - a.score);
}

// Variant C: both, each normalised to its own top score.
function scoreHybrid(text, rel) {
  const norm = (list) => {
    const top = list[0]?.score || 1;
    return new Map(list.map((x) => [x.key, x.score / top]));
  };
  const a = scoreByAliases(text);
  const b = scoreBySearch(text, rel);
  const na = norm(a), nb = norm(b);
  const keys = new Set([...na.keys(), ...nb.keys()]);
  // keep the raw alias score so thresholds stay interpretable
  const rawA = new Map(a.map((x) => [x.key, x.score]));
  return [...keys]
    .map((key) => ({ key, score: 0.65 * (na.get(key) ?? 0) + 0.35 * (nb.get(key) ?? 0), raw: rawA.get(key) ?? 0 }))
    .sort((x, y) => y.score - x.score);
}

// Variant D: curated aliases plus a player-vocabulary lexicon (lexicon.json), no rule search.
import { readFileSync } from "node:fs";
const LEX = Object.entries(JSON.parse(readFileSync(new URL("./lexicon.json", import.meta.url), "utf8")))
  .filter(([k]) => !k.startsWith("_"))
  .map(([key, cues]) => ({ key, cues: cues.map(([re, w]) => [new RegExp(re, "i"), w]) }));
// A cue right after a negation ("he didn't cheat", "no he wasn't late") does not count.
const NEGATION = /\b(not|no|never|didn.?t|wasn.?t|isn.?t|doesn.?t|don.?t|without)\s+(\w+\s+){0,2}$/i;
function cueHit(re, text) {
  const m = re.exec(text);
  if (!m) return false;
  return !NEGATION.test(text.slice(Math.max(0, m.index - 30), m.index));
}
function scoreByLexicon(text) {
  const alias = new Map(scoreByAliases(text).map((x) => [x.key, x.score]));
  return LEX.map(({ key, cues }) => ({
    key,
    score: cues.reduce((s, [re, w]) => s + (cueHit(re, text) ? w : 0), 0) + 0.5 * (alias.get(key) ?? 0),
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
}

export const VARIANTS = { aliases: scoreByAliases, search: scoreBySearch, hybrid: scoreHybrid, lexicon: scoreByLexicon };

/**
 * Route a description. thresholds: { call, options } on the variant's score scale.
 * call    -> confident: propose a call for the top situation
 * options -> plausible: show the top 3 situations to pick from
 * rules   -> no situation: show rule search results (game-rules question or unknown)
 */
export function route(text, rel, variant, thresholds, precomputed) {
  if (RULE_ID.test(text) && text.trim().split(/\s+/).length <= 3) return { route: "lookup", ranked: [] };
  const ranked = precomputed ?? VARIANTS[variant](text, rel);
  const top = ranked[0]?.score ?? 0;
  const second = ranked[1]?.score ?? 0;
  const confident = top >= thresholds.call && top - second >= (thresholds.margin ?? 0);
  if (confident) return { route: "call", ranked };
  if (top >= thresholds.options) return { route: "options", ranked };
  return { route: "rules", ranked };
}

const quoteOf = (id) => {
  const r = data.byId.get(id);
  if (!r) throw new Error(`Unknown citation ${id}`); // a template may never cite a missing rule
  return { id, title: r.title, text: r.text, effective: data.versions[r.doc === "CR-Glossary" ? "CR" : r.doc]?.effective };
};

/** Assemble the proposed call for a situation at a REL, from the index only. Quotes are never written by hand. */
export function assembleCall(key, rel) {
  const s = data.situations.find((x) => x.key === key);
  const lvl = rel === "regular" ? "regular" : rel;
  const remedyIds = lvl === "regular" ? s.regular : s.competitive;
  const consequence = consequenceBlock(data, s, lvl);
  const quotes = [...remedyIds, ...s.mtr].map(quoteOf);
  const text = [
    `Proposed call: ${s.situation}`,
    consequence,
    ...quotes.map((q) => `${q.id} (effective ${q.effective}): ${q.text.slice(0, 400)}`),
    `A proposal from the rules text. The judge makes the final call.`,
  ].join("\n");
  const issues = checkScope(data, text, lvl).filter((i) => i.severity === "error");
  return { key, rel: lvl, text, quotes, scopeErrors: issues };
}

/** Rules path: top rule hits for a game-rules question (no call is proposed). */
export function rulesFor(text, rel, limit = 10) {
  return data.search(text, { rel, limit }).map((h) => h.record.id);
}
