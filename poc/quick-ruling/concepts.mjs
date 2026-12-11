// Concept guides (tickets 0001-0006): recurring rules concepts a card's own rulings don't explain, shown with the
// card evidence. Content lives in concepts.json; rule quotes are read from index/rules.jsonl by id.
//   loadConcepts(list) validates entries and compiles their routing; throws on an unknown rule id or card.
//   matchConcepts(question, cards) -> matching concepts, best first: [{ key, title, steps, example, cites, score }]
//   withQuotes(concept) -> the concept plus rules: [{ id, text }] verbatim.
import { readFileSync } from "node:fs";

const here = (p) => new URL(p, import.meta.url);
const RULES = new Map(readFileSync(here("../../index/rules.jsonl"), "utf8").split("\n").filter(Boolean)
  .map((l) => JSON.parse(l)).map((r) => [r.id, r.text]));
const NAMES = new Set(JSON.parse(readFileSync(here("./data/card_names.json"), "utf8")).data.flatMap((n) => [n, ...n.split(" // ")]));
const WHERE = new Set(["question", "oracle", "either"]);

export function loadConcepts(list) {
  const seen = new Set();
  return list.map((c) => {
    if (!c.key || seen.has(c.key)) throw new Error(`concepts: missing or duplicate key ${c.key}`);
    seen.add(c.key);
    if (!c.title || !Array.isArray(c.steps) || c.steps.length < 2) throw new Error(`concepts ${c.key}: needs a title and at least 2 steps`);
    for (const id of c.cites ?? []) if (!RULES.has(id)) throw new Error(`concepts ${c.key}: cites ${id}, which is not in index/rules.jsonl`);
    if (!c.cites?.length) throw new Error(`concepts ${c.key}: cites no rule`);
    for (const n of c.example?.cards ?? []) if (!NAMES.has(n)) throw new Error(`concepts ${c.key}: example card ${n} is not a card name`);
    const compile = (groups = []) => groups.map((g) => {
      if (!WHERE.has(g.in)) throw new Error(`concepts ${c.key}: route group 'in' must be question, oracle or either`);
      return { in: g.in, any: g.any.map((p) => new RegExp(p, "i")), minCards: g.minCards ?? 0 };
    });
    if (!c.route?.all?.length) throw new Error(`concepts ${c.key}: route.all is empty`);
    return { ...c, _all: compile(c.route.all), _bonus: compile(c.route.bonus) };
  });
}

export const CONCEPTS = loadConcepts(JSON.parse(readFileSync(here("./concepts.json"), "utf8")).concepts);

// a group with minCards (oracle only) needs that many different cards to match, e.g. two replacement effects
const cardText = (c) => `${c.name ?? ""}\n${c.oracle ?? ""}`;
const hits = (g, question, oracle, cards) => {
  if (g.minCards) return cards.filter((c) => g.any.some((re) => re.test(cardText(c)))).length >= g.minCards ? g.minCards : 0;
  const texts = g.in === "question" ? [question] : g.in === "oracle" ? [oracle] : [question, oracle];
  return g.any.filter((re) => texts.some((t) => re.test(t))).length;
};

export function matchConcepts(question, cards = [], concepts = CONCEPTS) {
  const oracle = cards.map(cardText).join("\n");
  const out = [];
  for (const c of concepts) {
    const req = c._all.map((g) => hits(g, question, oracle, cards));
    if (req.some((n) => n === 0)) continue;
    const score = req.reduce((s, n) => s + n, 0) + c._bonus.reduce((s, g) => s + hits(g, question, oracle, cards), 0);
    out.push({ key: c.key, title: c.title, steps: c.steps, example: c.example, cites: c.cites, score });
  }
  return out.sort((a, b) => b.score - a.score);
}

export const withQuotes = (c) => ({ ...c, rules: c.cites.map((id) => ({ id, text: RULES.get(id) })) });
