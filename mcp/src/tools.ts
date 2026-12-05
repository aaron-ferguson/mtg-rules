/** Tool implementations as pure functions returning markdown (testable without a server). */
import { RulesData, RuleRecord, Rel } from "./data.js";

const MAX_CHARS = 12000;

function cite(d: RulesData, r: RuleRecord): string {
  return `_${d.version(r.doc)} · ${r.path}_`;
}

function fmtRecord(r: RuleRecord): string {
  if (r.doc === "CR" && (r.kind === "numbered" || r.kind === "lettered")) {
    const num = r.id.slice(3) + (r.kind === "numbered" ? "." : "");
    const [first, ...ex] = r.text.split("\n");
    return [`**${num}** ${first}`, ...ex.map((e) => `> ${e}`)].join("\n");
  }
  if (r.kind === "glossary") return `**${r.title}** (glossary)\n${r.text}`;
  if (r.doc === "CR") return `**${r.text}**`;
  const pen = r.penalty ? `\n**Penalty:** ${r.penalty}` : "";
  const rel = r.rel ? `\n_Applies at: ${r.rel.join(", ")} REL_` : "";
  return `### ${r.id} — ${r.title}${pen}${rel}\n\n${r.text}`;
}

function clip(s: string, path?: string): string {
  if (s.length <= MAX_CHARS) return s;
  return s.slice(0, MAX_CHARS) + `\n\n…[truncated; read the full text at ${path ?? "the cited file"} or request a narrower id]`;
}

function titleOf(d: RulesData, id: string): string {
  const r = d.byId.get(id);
  return r ? (r.doc === "CR" && r.rule_title && r.kind !== "rule" ? r.rule_title : r.title) : "";
}

export function getRule(d: RulesData, id: string, includeChildren = true, asOf?: string): string {
  // Citations from older rules versions: follow recorded renumberings (index/id_moves.json)
  let note = "";
  const asked = d.normalizeId(id) ?? d.idCandidates(id)[0] ?? id.trim();
  const moved = d.resolveMoved(asked, asOf);
  if (moved.steps.length) {
    const chain = moved.steps.map((st) => `${st.from} → ${st.to} (${st.effective})`).join(", ");
    note = `> **Renumbered:** ${asked}${asOf ? ` as cited under the rules of ${asOf}` : ""} is now **${moved.id}** — ${titleOf(d, moved.id)}. History: ${chain}.\n\n`;
    id = moved.id;
  } else if (!asOf) {
    const former = d.formerMeanings(asked);
    if (former.length) {
      const f = former[former.length - 1];
      note = `> **Note:** rule numbers changed on ${f.effective}. Before then, ${asked} held the text that is now **${f.now}** (${titleOf(d, f.now)}). If this citation predates ${f.effective}, read ${f.now} instead, or pass as_of.\n\n`;
    }
  }
  const nid = d.normalizeId(id);
  if (!nid) {
    const hits = d.search(id, { limit: 5 });
    return `No rule with id "${id}". Closest matches:\n` + hits.map((h) => `- ${h.record.id}: ${h.record.title}`).join("\n");
  }
  const r = d.byId.get(nid)!;
  const recs = includeChildren ? d.children(nid) : [r];
  const head = r.doc === "CR" && r.rule && r.kind !== "rule" ? `# CR ${r.rule}. ${r.rule_title ?? r.title}\n\n` : "";
  const body = recs.map(fmtRecord).join("\n\n");
  return clip(note + head + body + `\n\n${cite(d, r)}`, r.path);
}

export function searchRules(d: RulesData, query: string, opts: { doc?: string; rel?: Rel; limit?: number }): string {
  const hits = d.search(query, opts);
  if (!hits.length) return `No results for "${query}". Try different words, a keyword name, or define(term).`;
  const lines = hits.map((h, i) => {
    const r = h.record;
    const snippet = r.text.replace(/\s+/g, " ").slice(0, 220);
    const extra = [r.penalty ? `penalty: ${r.penalty}` : "", r.rel ? `REL: ${r.rel.join("/")}` : ""].filter(Boolean).join("; ");
    const title = r.doc === "CR" && r.rule_title ? `${r.rule_title}${r.title !== r.rule_title ? " — " + r.title : ""}` : r.title;
    return `${i + 1}. **${r.id}** (${title})${extra ? ` [${extra}]` : ""}\n   ${snippet}${r.text.length > 220 ? "…" : ""}\n   path: ${r.path}`;
  });
  return `Results for "${query}"${opts.rel && opts.rel !== "any" ? ` (REL: ${opts.rel})` : ""}:\n\n${lines.join("\n")}\n\nUse get_rule(id) for full text.`;
}

export function define(d: RulesData, term: string): string {
  const res = d.define(term);
  if (!res.length) return `No glossary entry for "${term}". Try search_rules("${term}").`;
  return res
    .map((e) => `**${e.term}**\n${e.text}${e.refs.length ? `\nRules: ${e.refs.join(", ")}` : ""}\n_${d.version("CR")} · ${e.path}_`)
    .join("\n\n");
}

export function getKeyword(d: RulesData, name: string): string {
  const k = d.keyword(name);
  if (!k) {
    const g = d.define(name);
    return g.length ? `"${name}" is not a keyword ability/action. Glossary:\n\n` + define(d, name) : `Unknown keyword "${name}". Try search_rules.`;
  }
  const [kname, info] = k;
  return `${kname} — ${info.type}\n\n` + getRule(d, info.id, true);
}

export function related(d: RulesData, id: string): string {
  const nid = d.normalizeId(id);
  if (!nid) return `Unknown id "${id}".`;
  const r = d.byId.get(nid)!;
  const out: string[] = [`# Related to ${nid} (${r.title})`];
  const cites = d.xrefs.cites[nid] ?? [];
  const citedBy = d.xrefs.cited_by[nid] ?? [];
  // include references to the parent numbered rule (e.g. 702.19 for 702.19c)
  const parent = nid.match(/^CR (\d{3}\.\d+)[a-z]$/)?.[1];
  const citedByParent = parent ? (d.xrefs.cited_by[`CR ${parent}`] ?? []) : [];
  const ruleLevel = r.rule ? (d.xrefs.cited_by[`CR ${r.rule}`] ?? []) : [];
  const t = (ids: string[]) => [...new Set(ids)].slice(0, 30).map((i) => `${i}${d.byId.get(i) ? ` (${d.byId.get(i)!.title})` : ""}`).join(", ");
  if (cites.length) out.push(`**Cites:** ${t(cites)}`);
  if (citedBy.length || citedByParent.length) out.push(`**Cited by:** ${t([...citedBy, ...citedByParent])}`);
  if (ruleLevel.length) out.push(`**Cites rule ${r.rule} generally:** ${t(ruleLevel)}`);
  if (r.doc === "CR" && r.rule) out.push(`**Parent rule:** CR ${r.rule} ${r.rule_title ?? ""}`);
  const keys = new Set([nid, r.rule ? `CR ${r.rule}` : "", parent ? `CR ${parent}` : ""]);
  const bridges = d.bridges.filter((b) => [...b.cr, ...b.policy].some((x) => keys.has(x)));
  for (const b of bridges) out.push(`**Bridge — ${b.concept}:** CR ${b.cr.join(", ")} ↔ ${b.policy.join(", ")}`);
  const sits = d.situations.filter((s) => [...s.regular, ...s.competitive, ...s.cr, ...s.mtr].some((x) => keys.has(x)));
  for (const s of sits) out.push(`**Judge situation "${s.key}":** ${s.situation}`);
  if (out.length === 1) out.push("No recorded cross-references.");
  return out.join("\n\n");
}

export function toc(d: RulesData, doc = "", section = ""): string {
  const docs: Record<string, string> = {
    CR: "comprehensive-rules",
    MTR: "tournament-rules",
    IPG: "infraction-procedure-guide",
    JAR: "judging-regular-rel",
    GLOSSARY: "comprehensive-rules/glossary",
  };
  const D = doc.toUpperCase();
  if (!D) {
    const v = Object.entries(d.versions).filter(([k]) => !k.startsWith("_")).map(([k, x]) => `- **${k}** — ${x.name} (effective ${x.effective}): toc("${k}")`);
    return `# MTG rules documents\n\n${v.join("\n")}\n- **Glossary**: toc("glossary")\n\nREL guidance: ${d.relRule}`;
  }
  const base = docs[D];
  if (!base) return `Unknown doc "${doc}". Use CR, MTR, IPG, JAR or glossary.`;
  let path = `${base}/README.md`;
  if (section) {
    const sec = section.trim();
    const id = d.normalizeId(D === "CR" ? (/^\d$/.test(sec) ? `CR section ${sec}` : `CR ${sec}`) : `${D} ${sec}`);
    const r = id ? d.byId.get(id) : undefined;
    if (!r) return `Unknown section "${section}" in ${D}.`;
    path = r.path;
  }
  const text = d.readRepoFile(path);
  return text ? clip(text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"), path) + `\n\n_${path}_` : `Missing ${path}`;
}

export function getInfraction(d: RulesData, situation: string, rel: Rel = "regular", includeText = true): string {
  const matches = d.matchSituations(situation, 3);
  const relLabel = rel === "any" ? "regular" : rel;
  const out: string[] = [`# Infraction lookup (REL: ${relLabel})`, `_${d.relRule}_`];
  if (!matches.length) {
    out.push("No curated situation matched. Falling back to search:");
    out.push(searchRules(d, situation, { rel, limit: 6 }));
    return out.join("\n\n");
  }
  const best = matches[0].situation;
  const policyIds = relLabel === "regular" ? best.regular : best.competitive;
  out.push(`## Best match: ${best.key}\n${best.situation}${best.note ? `\n\nNote: ${best.note}` : ""}`);
  if (includeText) {
    for (const id of policyIds) {
      const r = d.byId.get(id);
      if (r) out.push(fmtRecord(r) + `\n\n${cite(d, r)}`);
    }
    if (!policyIds.length) out.push("_No REL-specific remedy document for this situation; see the MTR/CR references below._");
  }
  const list = (label: string, ids: string[]) =>
    ids.length ? `**${label}:** ${ids.map((i) => `${i} (${d.byId.get(i)?.title ?? "?"})`).join(", ")}` : "";
  out.push(
    [
      list(relLabel === "regular" ? "Regular REL remedy (JAR)" : "Competitive REL infraction (IPG)", policyIds),
      list(relLabel === "regular" ? "Competitive-REL equivalent (IPG, for reference only — not applied at Regular REL)" : "Regular-REL equivalent (JAR)", relLabel === "regular" ? best.competitive : best.regular),
      list("Tournament rules (MTR, all RELs)", best.mtr),
      list("Game rules (CR)", best.cr),
    ]
      .filter(Boolean)
      .join("\n"),
  );
  if (matches.length > 1) out.push(`Other possible matches: ${matches.slice(1).map((m) => `${m.situation.key} — ${m.situation.situation}`).join("; ")}`);
  return clip(out.join("\n\n"));
}

export const JUDGE_PROMPT = (situation: string, rel: string) => `You are assisting a Magic: The Gathering judge at an event running at **${rel || "Regular (assume Regular if casual)"} Rules Enforcement Level**.

Situation reported by the judge:
"""
${situation}
"""

Produce a ruling using ONLY the official documents available through the mtg-rules tools. Procedure:
1. Establish the REL. Casual/store events are Regular REL: Judging at Regular REL (JAR) governs fixes and IPG penalties do NOT apply. Competitive/Professional REL uses the Infraction Procedure Guide (IPG). The Magic Tournament Rules (MTR) apply at every REL.
2. If cards are named, call get_card for each to get current Oracle text and official rulings.
3. Determine what the game rules say should have happened: search_rules / get_rule / get_keyword on the Comprehensive Rules (CR).
4. Identify the infraction or error type: get_infraction(situation, rel).
5. Read the full text of every rule you will rely on (get_rule). Do not rely on summaries or memory.
6. If facts that change the ruling are missing (e.g. how many actions happened since, whether a card was known), ask the judge for them before ruling or give the ruling for each case.

Answer format:
- **Ruling:** what to do now, step by step (the fix), and any penalty (Regular REL: usually none beyond education; say so).
- **Why:** 2–4 sentences.
- **Citations:** each as \`DOC id\` with a short verbatim quote, e.g. \`JAR Common Issues: missed-trigger\` — "…", \`CR 603.2\` — "…". Include document effective dates (rule numbers can change between versions; a citation is only unambiguous with its date).
- **Confidence / caveats:** note anything uncertain. Never invent a rule number or quote; if the documents don't cover it, say so and recommend the Head Judge's discretion.`;
