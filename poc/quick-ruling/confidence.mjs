// Answer confidence: should the app present an answer, or say "not sure, here is what we found, ask a judge"?
// The owner's rule: a confident wrong answer is worse than an honest "not sure", so this leans towards "low".
// confidence(question, pack) -> { level: "high" | "low", why: [...] }, from the evidence pack the player sees.
// Signals (each is evidence that the deciding fact is in the pack, not just related text):
//   ruling   an official ruling for one of these cards shares the question's specific words (not card names)
//   pair     a ruling for one card names another card in the question, or a card type the question is about
//   recipe   a curated interaction pattern (helpers.json weight >= 6, or a concept guide) fired and its rule is shown
import { readFileSync } from "node:fs";
import { tokenize } from "../../mcp/dist/data.js";

const HELP = JSON.parse(readFileSync(new URL("./helpers.json", import.meta.url), "utf8"));
const strong = (list) => list.filter((e) => (e[2] ?? 0) >= 6).map(([re, ids]) => [new RegExp(re, "im"), ids]);
const S_Q = strong(HELP.question), S_O = strong(HELP.oracle);
// words that say nothing about the deciding fact
const STOP = new Set("card cards creature creatures spell spells ability abilities control controls play player opponent turn would can could does do get gets one two three still also if when whenever".split(" "));

export function signals(question, pack) {
  const nameToks = new Set(pack.cards.flatMap((c) => tokenize(c.name)));
  const q = [...new Set(tokenize(question))].filter((t) => !nameToks.has(t) && !STOP.has(t) && t.length > 2);
  const shown = new Set(pack.rules.map((r) => r.id));
  let ruling = 0, pair = false;
  for (const r of pack.rulings) {
    const rt = new Set(tokenize(r.text));
    ruling = Math.max(ruling, q.filter((t) => rt.has(t)).length);
    for (const c of pack.cards) if (c.name !== r.card && tokenize(c.name.split(",")[0]).every((t) => rt.has(t))) pair = true;
  }
  const fired = [...S_Q.filter(([re]) => re.test(question)), ...S_O.filter(([re]) => pack.cards.some((c) => re.test(c.oracle)))]
    .filter(([, ids]) => ids.some((id) => shown.has(id))).length;
  const guides = (pack.concept_guides ?? []).length;
  return { ruling, pair, recipe: fired + guides, qWords: q.length };
}

export function confidence(question, pack) {
  const s = signals(question, pack);
  const why = [];
  if (s.pair) why.push("a ruling for one card names another card in the question");
  if (s.ruling >= 3) why.push(`an official ruling shares ${s.ruling} of the question's words`);
  if (s.recipe) why.push("a curated interaction pattern fired");
  return { level: why.length ? "high" : "low", why, signals: s };
}
