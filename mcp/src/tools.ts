/** Tool implementations as pure functions returning markdown (testable without a server). */
import { RulesData, RuleRecord, Rel, Situation } from "./data.js";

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
  out.push(consequenceBlock(d, best, relLabel));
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
      list(relLabel === "regular" ? "Regular REL remedy (JAR)" : `${relName(relLabel)} REL infraction (IPG)`, policyIds),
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

const relName = (rel: string) => rel.charAt(0).toUpperCase() + rel.slice(1);
const PENALTIES = ["Warning", "Game Loss", "Match Loss", "Disqualification"];

/**
 * Regular REL escalation, quoted verbatim from the JAR. Each entry is the start of a sentence in that record;
 * the full sentence is quoted. A test fails if a JAR update removes one (re-check this table then).
 */
export const JAR_SCOPE: Record<string, string[]> = {
  always: ["The fixes found in the Infraction Procedure Guide are designed"],
  "JAR Common Issues": ["If a player continues to repeat a mistake despite multiple reminders"],
  "JAR Overview": ["If they make no attempt to correct their behaviour", "If this does not stop the behaviour"],
  "JAR General Unwanted Behaviors": ["It can be useful to reinforce this education with a Game Loss", "Intentionally taking any of these actions"],
  "JAR Serious Problems": ["Every effort should be made to educate players", "Removing players in this way is called a Disqualification"],
};

/** The full sentence (to . ! ? or :) in text that starts with prefix, or null. */
export function sentenceFrom(text: string, prefix: string): string | null {
  const i = text.indexOf(prefix);
  if (i < 0) return null;
  // the sentence ends after the anchor ("Upgrade: …" must not stop at its own label)
  const rest = text.slice(i + prefix.length).match(/^[^]*?[.!?:](?=\s|$)/);
  return rest ? (prefix + rest[0]).trim() : null;
}

/**
 * The consequence that may be proposed at this REL, quoted from the documents.
 * Regular: the JAR fix, plus the JAR's own escalation sentences for the kind of problem.
 * Competitive/Professional: the IPG base penalty (the IPG uses the same penalties at both levels).
 */
export function consequenceBlock(d: RulesData, s: Situation, rel: string): string {
  const out = [`## Consequence at ${relName(rel)} REL`];
  if (rel === "regular") {
    const quote = (id: string, prefix: string) => {
      const q = sentenceFrom(d.byId.get(id)?.text ?? "", prefix);
      return q ? `- "${q}" (${id})` : null;
    };
    const lines = [quote("JAR Overview", JAR_SCOPE.always[0])];
    const kinds = new Set(s.regular.map((id) => (id.startsWith("JAR Common Issues") ? "JAR Common Issues" : id)));
    const escalates = kinds.has("JAR Overview") || kinds.has("JAR General Unwanted Behaviors") || kinds.has("JAR Serious Problems");
    for (const k of kinds) for (const pre of JAR_SCOPE[k] ?? []) lines.push(quote(k === "JAR Common Issues" ? "JAR Overview" : k, pre));
    out.push(...(lines.filter(Boolean) as string[]));
    out.push(
      s.regular.length === 0
        ? "No JAR section covers this; the MTR applies at every REL (see below)."
        : kinds.has("JAR Serious Problems") && !kinds.has("JAR General Unwanted Behaviors")
          ? "Serious Problem: act as quoted above."
          : escalates
            ? "First occurrence: educate the player; escalate only as quoted above."
            : "No penalty for a first occurrence: apply the JAR fix and remind the player to play carefully.",
    );
  } else {
    const pens = s.competitive.map((id) => d.byId.get(id)).filter((r): r is RuleRecord => !!r && !!r.penalty);
    if (pens.length)
      for (const r of pens) {
        out.push(`- **Penalty: ${r.penalty}** — ${r.id} (${r.title})`);
        for (const a of d.ipgAdjustments.filter((x) => x.applies_to.includes(r.id))) {
          const q = sentenceFrom(d.byId.get(a.source)?.text ?? "", a.anchor);
          if (q) out.push(`  - ${a.kind === "upgrade" ? "Upgrade" : "Downgrade"} to ${a.to}: "${q.replace(/^(Upgrade|Downgrade):\s*/, "")}" (${a.source})`);
        }
      }
    else out.push("No IPG infraction applies; follow the MTR/CR references below.");
    out.push("The IPG uses the same penalties at Competitive and Professional REL. Upgrades, downgrades and Head Judge deviations: see the infraction text and IPG 1.2.");
  }
  return out.join("\n");
}

export interface ScopeIssue {
  severity: "error" | "warning";
  message: string;
}

/**
 * Check that the consequences proposed in a drafted ruling are scoped to the REL.
 * Heuristic and deliberately strict: it flags, it doesn't rewrite. Use before showing a ruling.
 */
export function checkScope(d: RulesData, ruling: string, rel: Rel): ScopeIssue[] {
  const lvl = rel === "any" ? "regular" : rel;
  const issues: ScopeIssue[] = [];
  const lines = ruling.split(/\n+/);
  const NEG = /\b(not|no|isn[’']t|never|instead of|rather than|for reference)\b/i;
  const sentences = ruling.match(/[^.!?\n]+[.!?]?/g) ?? [];
  const ipgCited = [...new Set(ruling.match(/IPG \d+\.\d+/g) ?? [])];
  const qualifier = /competitive|professional|reference|not appl|doesn[’']t apply|does not apply|would be|at higher/i;
  if (lvl === "regular") {
    // a penalty named in a negated or reference-only sentence ("not an IPG Match Loss") isn't proposed
    const asserted = (re: RegExp) => sentences.some((x) => re.test(x) && !NEG.test(x));
    if (asserted(/\bMatch Loss\b/)) issues.push({ severity: "error", message: "Match Loss is not a Regular REL consequence (JAR)." });
    if (/(issue|give|receive|assess|apply|penalty[: ]+)(s|ed|ing)?\s+(him|her|them|the player\s+)?(a\s+)?Warning\b/i.test(ruling) || /Penalty:\s*\**\s*Warning/i.test(ruling))
      issues.push({ severity: "error", message: "A Warning penalty is an IPG consequence; at Regular REL, educate the player instead (JAR)." });
    if (asserted(/\bGame Loss\b/)) {
      const ok = /JAR (Overview|General Unwanted Behaviors)/.test(ruling) && /(repeat|again|continu|reminder|persist)/i.test(ruling);
      if (!ok) issues.push({ severity: "error", message: "At Regular REL a Game Loss is only for unwanted behaviour that continues after reminders; cite JAR Overview or JAR General Unwanted Behaviors and say it was repeated." });
    }
    if (asserted(/Disqualif/i) && !/JAR Serious Problems/.test(ruling)) {
      const named = /Serious Problem/.test(ruling) && /JAR /.test(ruling);
      issues.push({ severity: named ? "warning" : "error", message: "Disqualification at Regular REL is only for Serious Problems; cite JAR Serious Problems." });
    }
    for (const id of ipgCited) {
      const where = lines.filter((l) => l.includes(id));
      if (where.some((l) => !qualifier.test(l)))
        issues.push({ severity: "warning", message: `${id} is cited without saying it applies only at Competitive/Professional REL.` });
    }
    if (!/JAR /.test(ruling)) issues.push({ severity: "warning", message: "No JAR citation: Regular REL fixes come from Judging at Regular REL." });
  } else {
    // an infraction cited only to rule it out ("This is not Cheating (IPG 4.8)") carries no penalty
    const ruledOut = (id: string) => {
      const name = (d.byId.get(id)?.title ?? "").split("—").pop()?.trim();
      const affirmed = sentences.some((x) => x.includes(id) && !NEG.test(x));
      return !affirmed && !!name && new RegExp(`\\bnot\\s+(an?\\s+)?${name}`, "i").test(ruling);
    };
    for (const id of ipgCited) {
      if (ruledOut(id)) continue;
      const pen = d.byId.get(id)?.penalty;
      if (pen && pen !== "No Penalty" && !ruling.includes(pen))
        issues.push({ severity: "error", message: `${id} carries a base penalty of ${pen}, which the ruling doesn't state.` });
    }
    for (const v of adjustmentIssues(d, ruling, ipgCited.filter((id) => !ruledOut(id)), sentences, NEG)) issues.push(v);
    if (!ipgCited.length) issues.push({ severity: "warning", message: `No IPG citation: ${relName(lvl)} REL penalties come from the Infraction Procedure Guide.` });
    for (const l of lines)
      if (/JAR /.test(l) && /(remedy|fix|apply|use)/i.test(l) && !/regular|casual|reference/i.test(l))
        issues.push({ severity: "warning", message: "JAR is cited as the remedy, but JAR applies only at Regular REL." });
  }
  return issues;
}

const ORDER = ["No Penalty", "Warning", "Game Loss", "Match Loss", "Disqualification"];

/**
 * Competitive/Professional: every penalty a ruling proposes must be the base penalty of a cited infraction or an
 * IPG upgrade/downgrade of it (index/ipg_adjustments.json), and the ruling must state that adjustment's condition.
 */
export function adjustmentIssues(d: RulesData, ruling: string, cited: string[], sentences: string[], NEG: RegExp): ScopeIssue[] {
  const issues: ScopeIssue[] = [];
  const base = new Map(cited.map((id) => [id, d.byId.get(id)?.penalty ?? ""]));
  const proposed = PENALTIES.filter((p) => sentences.some((x) => new RegExp(`\\b${p}\\b`).test(x) && !NEG.test(x)));
  for (const p of proposed) {
    if ([...base.values()].includes(p)) continue;
    // general exceptions (Head Judge deviation, staff-error downgrade) only count when the ruling invokes them
    const general = d.ipgAdjustments.filter((a) => a.applies_to.includes("*") && new RegExp(a.cue, "i").test(ruling) &&
      (a.to === "*any" || (a.to === "*lower" && [...base.values()].some((b) => ORDER.indexOf(p) >= 0 && ORDER.indexOf(p) < ORDER.indexOf(b)))));
    if (general.length) continue;
    // the penalty belongs to another infraction the ruling names without citing ("investigate for Cheating (Disqualification)")
    const namedElsewhere = d.records.filter((r) => r.doc === "IPG" && r.penalty === p && !base.has(r.id)).find((r) => {
      const name = r.title.split("—").pop()!.trim();
      return sentences.some((x) => x.includes(name) && new RegExp(`\\b${p}\\b`).test(x));
    });
    if (namedElsewhere) {
      issues.push({ severity: "warning", message: `${p} belongs to ${namedElsewhere.title}; cite ${namedElsewhere.id}.` });
      continue;
    }
    const options = d.ipgAdjustments.filter((a) => a.to === p && a.applies_to.some((t) => base.has(t)));
    if (!options.length) {
      issues.push({ severity: "error", message: `${p} is neither the base penalty of ${[...base.keys()].join(", ") || "the cited infractions"} nor an IPG upgrade/downgrade of it (a Head Judge deviation must say so; IPG 1.2).` });
      continue;
    }
    const met = options.filter((a) => new RegExp(a.cue, "i").test(ruling));
    if (!met.length)
      issues.push({
        severity: "warning",
        message: `${p} is allowed only under a condition the ruling doesn't state: ${options.map((a) => `"${a.anchor}…" (${a.source})`).join(" or ")}.`,
      });
  }
  return issues;
}

export function checkRulingScope(d: RulesData, ruling: string, rel: Rel): string {
  const issues = checkScope(d, ruling, rel);
  const lvl = rel === "any" ? "regular" : rel;
  if (!issues.length) return `Scope check (${relName(lvl)} REL): OK — consequences are scoped to this REL.`;
  return [`Scope check (${relName(lvl)} REL): ${issues.length} issue(s)`, ...issues.map((i) => `- [${i.severity}] ${i.message}`)].join("\n");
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
6. Scope the consequence to the REL, using the "Consequence at … REL" section of get_infraction:
   - Regular: the JAR fix plus education. No Warnings and no Match Loss. A Game Loss only for unwanted behaviour that continues after reminders (JAR Overview / JAR General Unwanted Behaviors), and Disqualification only for Serious Problems (JAR Serious Problems). Mention IPG only as "for reference, not applied at Regular REL".
   - Competitive and Professional: the IPG base penalty for the infraction (the same at both levels), with any upgrade or downgrade explained from the IPG text.
   Before answering, call check_ruling_scope(your ruling, rel) and fix every issue it reports.
7. If facts that change the ruling are missing (e.g. how many actions happened since, whether a card was known), ask the judge for them before ruling or give the ruling for each case.

Answer format:
- **Ruling:** what to do now, step by step (the fix), and the consequence scoped to the REL (step 6).
- **Why:** 2–4 sentences.
- **Citations:** each as \`DOC id\` with a short verbatim quote, e.g. \`JAR Common Issues: missed-trigger\` — "…", \`CR 603.2\` — "…". Include document effective dates (rule numbers can change between versions; a citation is only unambiguous with its date).
- **Confidence / caveats:** note anything uncertain. Never invent a rule number or quote; if the documents don't cover it, say so and recommend the Head Judge's discretion.`;
