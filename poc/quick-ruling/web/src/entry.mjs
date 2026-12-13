// Browser bundle of the no-AI engine: card finding, card evidence, concept guides, situation calls.
import { findCards } from "/home/user/mtg-rules/poc/quick-ruling/confirm.mjs";
import { answerEvidence } from "/home/user/mtg-rules/poc/quick-ruling/card_engine.mjs";
import { confidence } from "/home/user/mtg-rules/poc/quick-ruling/confidence.mjs";
import { VARIANTS, assembleCall, data } from "/home/user/mtg-rules/poc/quick-ruling/pipeline.mjs";
export { findCards, answerEvidence, confidence, assembleCall, data };
// the situation router from exam.mjs, with the thresholds tuned there (results/exam.txt)
const TH = { call: 9, options: 0.5, margin: 3, callIfRules: 8 };
const RULES_Q = /\b(can|could|does|do|how|what happens|who.?s right|who is right|is it legal|respond|in response|on the stack|resolve|interact|work with|works with)\b/i;
const ERROR_WORDS = /\b(forgot|forget|missed|drew|late|illegal|cheat|judge|penalty|warning|marked|slow|stole|took|deck ?list|mulligan|mull|shuffl|concede|draw\b|prize|proxy|advice)/i;
export function situations(text, nCards) {
  const ranked = VARIANTS.lexicon(text);
  const top = ranked[0]?.score ?? 0, second = ranked[1]?.score ?? 0;
  const looksRules = (nCards > 0 || RULES_Q.test(text)) && !ERROR_WORDS.test(text);
  if (top >= TH.call && top - second >= TH.margin && !(looksRules && top < TH.callIfRules)) return { route: "call", key: ranked[0].key, ranked, looksRules };
  if (top >= TH.options) return { route: "options", ranked, looksRules };
  return { route: looksRules || nCards ? "rules" : "unclear", ranked, looksRules };
}
export const situationTitle = (key) => data.situations.find((s) => s.key === key)?.situation ?? key;
export const ruleText = (id) => data.byId.get(id);
