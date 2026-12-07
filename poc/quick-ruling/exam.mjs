// Final exam for the free (no-AI) Quick mode. Thresholds are tuned on the dev set (data/player_descriptions.jsonl);
// the holdout (data/holdout/situations_v2.jsonl) is scored once and only aggregates are printed.
// Success, per item:
//   situation  -> a correct direct call, or the right situation among the 3 offered ("Which of these happened?")
//   RULES      -> routed to the card/rules engine (directly, or as the "It's a card question" choice on the picker)
//   OUT        -> no direct call
import { readFileSync, writeFileSync } from "node:fs";
import { VARIANTS } from "./pipeline.mjs";
import { detectCards } from "./card_engine.mjs";

const load = (p) => readFileSync(new URL(p, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const RULES_Q = /\b(can|could|does|do|how|what happens|who.?s right|who is right|is it legal|respond|in response|on the stack|resolve|interact|work with|works with)\b/i;
const ERROR_WORDS = /\b(forgot|forget|missed|drew|late|illegal|cheat|judge|penalty|warning|marked|slow|stole|took|deck ?list|mulligan|mull|shuffl|concede|draw\b|prize|proxy|advice)/i;

export function decide(text, th) {
  const ranked = VARIANTS.lexicon(text);
  const top = ranked[0]?.score ?? 0, second = ranked[1]?.score ?? 0;
  const cards = detectCards(text);
  const looksRules = (cards.length > 0 || RULES_Q.test(text)) && !ERROR_WORDS.test(text);
  if (top >= th.call && top - second >= th.margin && !(looksRules && top < th.callIfRules)) return { route: "call", key: ranked[0].key, ranked, looksRules };
  if (top >= th.options) return { route: "options", ranked, looksRules };
  return { route: looksRules || cards.length ? "rules" : "unclear", ranked, looksRules };
}

const ok = (it, k) => k === it.label || (it.also ?? []).includes(k);
function grade(items, th) {
  const g = { n: items.length, success: 0, wrongCall: 0, byKind: {} };
  for (const it of items) {
    const kind = it.label === "RULES" ? "RULES" : it.label === "OUT" ? "OUT" : "situation";
    const k = (g.byKind[kind] ??= { n: 0, success: 0, wrongCall: 0, direct: 0 });
    const d = decide(it.text, th);
    let s = false;
    if (d.route === "call") {
      k.direct++;
      s = kind === "situation" && ok(it, d.key);
      if (!s) { g.wrongCall++; k.wrongCall++; }
    } else if (kind === "situation") s = d.route === "options" && d.ranked.slice(0, 3).some((x) => ok(it, x.key));
    else if (kind === "RULES") s = d.route === "rules" || (d.route === "options" && d.looksRules) || (it.also ?? []).some((a) => d.ranked.slice(0, 3).some((x) => x.key === a) && d.route === "options");
    else s = true;
    k.n++; if (s) { k.success++; g.success++; }
  }
  return g;
}

function tune(dev) {
  let best = null;
  for (const call of [5, 6, 7, 8, 9, 10, 12]) for (const options of [0.5, 1, 1.5, 2, 3]) for (const margin of [0, 1, 2, 3]) for (const callIfRules of [8, 10, 14, 99]) {
    const th = { call, options, margin, callIfRules };
    const g = grade(dev, th);
    const value = g.success - 4 * g.wrongCall; // a wrong direct call costs four successes
    if (!best || value > best.value) best = { th, value, g };
  }
  return best;
}

const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;
const report = (name, g) => {
  const lines = [`${name}: success ${g.success}/${g.n} = ${pct(g.success, g.n)}, wrong direct calls ${g.wrongCall} (${pct(g.wrongCall, g.n)})`];
  for (const [k, v] of Object.entries(g.byKind)) lines.push(`  ${k.padEnd(9)} ${v.success}/${v.n} = ${pct(v.success, v.n)}; direct calls ${v.direct}, wrong ${v.wrongCall}`);
  return lines.join("\n");
};

const dev = load("./data/player_descriptions.jsonl");
const best = tune(dev);
const out = [`Thresholds tuned on dev: ${JSON.stringify(best.th)}`, report("DEV (160, seen while building)", best.g)];
if (process.argv.includes("--holdout")) {
  const hold = load("./data/holdout/situations_v2.jsonl");
  out.push(report(`HOLDOUT (${hold.length}, never read)`, grade(hold, best.th)));
}
console.log(out.join("\n"));
writeFileSync(new URL("./results/exam.txt", import.meta.url), out.join("\n") + "\n");
