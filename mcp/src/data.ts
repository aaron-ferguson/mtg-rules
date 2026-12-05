/**
 * Loads the generated index/ files and provides lookup + BM25 search over every
 * rule, subrule, policy section and glossary entry.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Doc = "CR" | "CR-Glossary" | "MTR" | "IPG" | "JAR";
export type Rel = "regular" | "competitive" | "professional" | "any";

export interface RuleRecord {
  id: string;
  doc: Doc;
  kind: string; // section | rule | numbered | lettered | glossary
  title: string;
  text: string;
  path: string;
  refs?: string[];
  rule?: string;
  rule_title?: string;
  section?: string;
  rel?: string[];
  penalty?: string | null;
}

interface FileEntry {
  id: string;
  doc: string;
  title: string;
  path: string;
  tokens: number;
  summary?: string | null;
  tags?: string[];
}

export interface Situation {
  key: string;
  situation: string;
  aliases: string[];
  regular: string[];
  competitive: string[];
  cr: string[];
  mtr: string[];
  note?: string;
}

export interface IpgAdjustment {
  applies_to: string[]; // IPG ids, or "*" for every infraction
  kind: "upgrade" | "downgrade" | "deviation";
  to: string; // penalty, or "*lower" / "*any"
  source: string; // IPG record holding the condition
  anchor: string; // start of the verbatim IPG sentence stating the condition
  cue: string; // regex a ruling must match to show the condition applies
}

export interface SearchHit {
  record: RuleRecord;
  score: number;
}

const STOP = new Set(
  "a an and are as at be but by can do does for from has have how i if in into is it its me my of on or our so than that the their them then there these they this to was we what when where which while who why will with would you your".split(
    " ",
  ),
);

export function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z0-9.]+/)
    .flatMap((t) => (/^\d{3}\.\d+[a-z]?$/.test(t) ? [t] : t.split(".")))
    .filter((t) => t && !STOP.has(t))
    .map(stem);
}

function stem(t: string): string {
  if (/^\d/.test(t) || t.length <= 3) return t;
  if (t.endsWith("ies") && t.length > 4) return t.slice(0, -3) + "y";
  if (t.endsWith("ing") && t.length > 5) return t.slice(0, -3);
  if (t.endsWith("ed") && t.length > 4) return t.slice(0, -2);
  if (t.endsWith("es") && t.length > 4 && /(s|x|z|ch|sh)es$/.test(t)) return t.slice(0, -2);
  if (t.endsWith("s") && !t.endsWith("ss")) return t.slice(0, -1);
  return t;
}

export function repoRoot(): string {
  if (process.env.MTG_RULES_DIR) return resolve(process.env.MTG_RULES_DIR);
  // dist/index.js or dist/test/x.js -> repo root is the parent of mcp/
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i++) {
    if (existsSync(join(dir, "index", "rules.jsonl"))) return dir;
    dir = dirname(dir);
  }
  throw new Error("Cannot find the mtg-rules repo (index/rules.jsonl). Set MTG_RULES_DIR.");
}

export class RulesData {
  root: string;
  records: RuleRecord[] = [];
  byId = new Map<string, RuleRecord>();
  files: FileEntry[] = [];
  fileByPath = new Map<string, FileEntry>();
  glossary: Record<string, { text: string; refs: string[]; path: string }> = {};
  keywords: Record<string, { id: string; type: string; path: string }> = {};
  xrefs: { cites: Record<string, string[]>; cited_by: Record<string, string[]> } = { cites: {}, cited_by: {} };
  aliases: Record<string, string[]> = {};
  situations: Situation[] = [];
  relRule = "";
  bridges: { concept: string; cr: string[]; policy: string[] }[] = [];
  versions: Record<string, { name: string; effective: string; source: string }> = {};
  /** Renumbering history (index/id_moves.json), oldest first: ids that moved when a document was updated. */
  idMoves: { to_versions: Record<string, string>; moves: Record<string, string> }[] = [];
  /** IPG penalty upgrades/downgrades (index/ipg_adjustments.json). */
  ipgAdjustments: IpgAdjustment[] = [];

  // BM25 state
  private docTokens: Map<string, number>[] = [];
  private docLen: number[] = [];
  private df = new Map<string, number>();
  private avgLen = 0;

  constructor(root = repoRoot()) {
    this.root = root;
    const idx = (f: string) => join(root, "index", f);
    const json = (f: string, dflt: unknown = {}) => (existsSync(idx(f)) ? JSON.parse(readFileSync(idx(f), "utf8")) : dflt);
    this.records = readFileSync(idx("rules.jsonl"), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l: string) => JSON.parse(l));
    for (const r of this.records) this.byId.set(r.id, r);
    this.files = json("files.json", []);
    for (const f of this.files) this.fileByPath.set(f.path, f);
    this.glossary = json("glossary.json");
    this.keywords = json("keywords.json");
    this.xrefs = json("xrefs.json", { cites: {}, cited_by: {} });
    this.aliases = json("aliases.json");
    const inf = json("infractions.json", { situations: [], rel_rule: "" });
    this.situations = inf.situations;
    this.relRule = inf.rel_rule;
    this.bridges = json("bridges.json", { bridges: [] }).bridges;
    this.versions = json("versions.json");
    this.idMoves = json("id_moves.json", []);
    this.ipgAdjustments = json("ipg_adjustments.json", { adjustments: [] }).adjustments;
    this.buildIndex();
  }

  private buildIndex() {
    let total = 0;
    for (const r of this.records) {
      const f = this.fileByPath.get(r.path);
      const tf = new Map<string, number>();
      const add = (s: string | undefined | null, w: number) => {
        if (!s) return;
        for (const t of tokenize(s)) tf.set(t, (tf.get(t) ?? 0) + w);
      };
      add(r.text, 1);
      add(r.title, 3);
      if (r.rule_title) add(r.rule_title, 1);
      // file-level enrichment applies weakly to every record in the file
      if (f) {
        add(f.summary, 0.5);
        add((f.tags ?? []).join(" "), 0.5);
      }
      if (r.penalty) add(r.penalty, 1);
      let len = 0;
      for (const v of tf.values()) len += v;
      this.docTokens.push(tf);
      this.docLen.push(len);
      total += len;
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    }
    this.avgLen = total / Math.max(1, this.records.length);
  }

  version(doc: string): string {
    const key = doc === "CR-Glossary" ? "CR" : doc;
    const v = this.versions[key];
    return v ? `${v.name}, effective ${v.effective}` : doc;
  }

  /** Normalize user input like "702.19c", "cr 702.19", "MTR3.4", "ipg 2.1" to a record id. */
  normalizeId(input: string): string | null {
    const s = input.trim();
    if (this.byId.has(s)) return s;
    for (const c of this.idCandidates(s)) if (this.byId.has(c)) return c;
    // case-insensitive fallback
    const low = s.toLowerCase();
    for (const id of this.byId.keys()) if (id.toLowerCase() === low) return id;
    return null;
  }

  /** Canonical id spellings for user input, whether or not the id exists in the current rules. */
  idCandidates(input: string): string[] {
    const s = input.trim();
    const m = s.match(/^(?:(cr|mtr|ipg|jar)\s*)?(.+)$/i);
    const doc = (m?.[1] ?? "").toUpperCase();
    let rest = (m?.[2] ?? s).trim().replace(/\.$/, "");
    if (/^appendix\s+/i.test(rest)) rest = rest.replace(/^appendix\s+/i, "").toUpperCase();
    const candidates: string[] = [];
    if (doc) candidates.push(`${doc} ${rest}`);
    else if (/^\d{3}(\.\d+[a-z]?)?$/.test(rest)) candidates.push(`CR ${rest}`);
    else if (/^section\s+\d$/i.test(rest)) candidates.push(`CR ${rest.toLowerCase()}`);
    else if (/^\d{1,2}(\.\d{1,2})?$/.test(rest)) candidates.push(`MTR ${rest}`, `IPG ${rest}`);
    return candidates;
  }

  /**
   * Follow renumberings for an id cited under an older rules version.
   * asOf: date of the rules the citation came from (anything Date can parse, e.g. "2026-08-07").
   * Without asOf, only ids that no longer exist are followed. Returns the current id and each step.
   */
  resolveMoved(id: string, asOf?: string): { id: string; steps: { from: string; to: string; effective: string }[] } {
    const cutoff = asOf ? Date.parse(asOf) : NaN;
    const steps: { from: string; to: string; effective: string }[] = [];
    let cur = id;
    for (const h of this.idMoves) {
      const to = h.moves[cur];
      if (!to) continue;
      const effective = h.to_versions[cur.split(" ")[0]] ?? "";
      const applies = asOf ? !isNaN(cutoff) && cutoff < Date.parse(effective) : !this.byId.has(id);
      if (!applies) continue;
      steps.push({ from: cur, to, effective });
      cur = to;
    }
    return { id: cur, steps };
  }

  /** Renumberings in which this id was given to a different rule's text: [{date, now}] */
  formerMeanings(id: string): { effective: string; now: string }[] {
    return this.idMoves
      .filter((h) => h.moves[id])
      .map((h) => ({ effective: h.to_versions[id.split(" ")[0]] ?? "", now: h.moves[id] }));
  }

  /** All records under an id: "CR 702.19" -> 702.19 + 702.19a..; "CR 702" -> everything in 702. */
  children(id: string): RuleRecord[] {
    const r = this.byId.get(id);
    if (!r) return [];
    if (r.doc !== "CR") return [r];
    const num = id.slice(3);
    if (/^section \d$/.test(num)) return this.records.filter((x) => x.doc === "CR" && x.section?.startsWith(num.slice(-1) + "."));
    if (/^\d{3}$/.test(num)) return this.records.filter((x) => x.doc === "CR" && x.rule === num);
    if (/^\d{3}\.\d+$/.test(num)) return this.records.filter((x) => x.doc === "CR" && (x.id === id || new RegExp(`^CR ${num.replace(".", "\\.")}[a-z]$`).test(x.id)));
    return [r];
  }

  search(query: string, opts: { doc?: string; rel?: Rel; limit?: number } = {}): SearchHit[] {
    const limit = opts.limit ?? 8;
    const q = tokenize(query);
    const k1 = 1.2;
    const b = 0.75;
    const N = this.records.length;
    const scores = new Map<number, number>();
    for (const t of new Set(q)) {
      const df = this.df.get(t);
      if (!df) continue;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      this.docTokens.forEach((tf, i) => {
        const f = tf.get(t);
        if (!f) return;
        const s = (idf * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * this.docLen[i]) / this.avgLen));
        scores.set(i, (scores.get(i) ?? 0) + s);
      });
    }
    // alias boosts: phrases contained in the query
    const qn = " " + query.toLowerCase().replace(/[^a-z0-9.\s]/g, " ").replace(/\s+/g, " ") + " ";
    const idIndex = new Map<string, number>();
    this.records.forEach((r, i) => idIndex.set(r.id, i));
    const boostIds = new Map<string, number>();
    const qset = new Set(q);
    for (const [phrase, ids] of Object.entries(this.aliases)) {
      const p = " " + phrase.replace(/[^a-z0-9.\s]/g, " ").replace(/\s+/g, " ").trim() + " ";
      let w = 0;
      if (p.trim().length >= 3 && qn.includes(p)) {
        w = 2 + p.trim().split(" ").length * 2; // exact phrase
      } else {
        // all content words of the alias appear somewhere in the query
        const at = this.aliasTokens(phrase);
        if (at.length >= 2 && at.every((t) => qset.has(t))) w = 1 + at.length;
      }
      if (w) for (const id of ids) boostIds.set(id, Math.max(boostIds.get(id) ?? 0, w));
    }
    for (const [id, w] of boostIds) {
      const i = idIndex.get(id);
      if (i !== undefined) scores.set(i, (scores.get(i) ?? 0) + w);
    }
    // explicit rule numbers in the query
    for (const m of query.matchAll(/\b(\d{3}\.\d+[a-z]?)\b/g)) {
      const i = idIndex.get(`CR ${m[1]}`);
      if (i !== undefined) scores.set(i, (scores.get(i) ?? 0) + 20);
    }
    const rel = opts.rel ?? "any";
    const docFilter = opts.doc?.toUpperCase();
    const hits: SearchHit[] = [];
    for (const [i, s] of scores) {
      const r = this.records[i];
      if (docFilter) {
        if (docFilter === "GLOSSARY" ? r.doc !== "CR-Glossary" : r.doc !== docFilter && !(docFilter === "CR" && r.doc === "CR-Glossary")) continue;
      }
      let score = s;
      if (rel === "regular") {
        if (r.doc === "IPG") score *= 0.6;
        if (r.doc === "JAR") score *= 1.5;
      } else if (rel === "competitive" || rel === "professional") {
        if (r.doc === "JAR") score *= 0.4;
        if (r.doc === "IPG") score *= 1.3;
      }
      if (r.kind === "section" && r.doc === "CR") score *= 0.3;
      hits.push({ record: r, score });
    }
    hits.sort((a, b) => b.score - a.score);
    return hits.slice(0, limit);
  }

  private aliasTokenCache = new Map<string, string[]>();
  private aliasTokens(phrase: string): string[] {
    let t = this.aliasTokenCache.get(phrase);
    if (!t) {
      t = [...new Set(tokenize(phrase))];
      this.aliasTokenCache.set(phrase, t);
    }
    return t;
  }

  define(term: string): { term: string; text: string; refs: string[]; path: string }[] {
    const t = term.trim().toLowerCase();
    const entries = Object.entries(this.glossary);
    const exact = entries.filter(([k]) => k.toLowerCase() === t);
    if (exact.length) return exact.map(([k, v]) => ({ term: k, ...v }));
    const starts = entries.filter(([k]) => k.toLowerCase().startsWith(t) || k.toLowerCase().split(/,\s*/).includes(t));
    if (starts.length) return starts.slice(0, 5).map(([k, v]) => ({ term: k, ...v }));
    const contains = entries.filter(([k]) => k.toLowerCase().includes(t));
    return contains.slice(0, 5).map(([k, v]) => ({ term: k, ...v }));
  }

  keyword(name: string) {
    const n = name.trim().toLowerCase();
    const e = Object.entries(this.keywords);
    return (
      e.find(([k]) => k.toLowerCase() === n) ??
      e.find(([k]) => k.toLowerCase().replace(/[^a-z]/g, "") === n.replace(/[^a-z]/g, "")) ??
      e.find(([k]) => k.toLowerCase().startsWith(n))
    );
  }

  matchSituations(text: string, limit = 3): { situation: Situation; score: number }[] {
    const qn = " " + text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ") + " ";
    const qt = new Set(tokenize(text));
    const out = this.situations.map((s) => {
      let score = 0;
      for (const a of s.aliases) {
        const p = " " + a.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim() + " ";
        if (qn.includes(p)) score += 3 + p.trim().split(" ").length;
      }
      const st = new Set(tokenize(s.situation + " " + s.aliases.join(" ")));
      for (const t of qt) if (st.has(t)) score += 1;
      return { situation: s, score };
    });
    return out.filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
  }

  readRepoFile(rel: string): string | null {
    const p = join(this.root, rel);
    if (!p.startsWith(this.root) || !existsSync(p)) return null;
    return readFileSync(p, "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
  }
}
