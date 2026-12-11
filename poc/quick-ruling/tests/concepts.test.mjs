// Concept guides: curated rules concepts the card engine shows when a question needs a rule no single card's
// ruling states (tickets 0001-0006). Run: node --test poc/quick-ruling/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadConcepts, matchConcepts, CONCEPTS } from "../concepts.mjs";
import { answerEvidence, getCard } from "../card_engine.mjs";

const RULES = new Map(readFileSync(new URL("../../../index/rules.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean)
  .map((l) => JSON.parse(l)).map((r) => [r.id, r.text]));
const NAMES = new Set(JSON.parse(readFileSync(new URL("../data/card_names.json", import.meta.url), "utf8")).data.flatMap((n) => [n, ...n.split(" // ")]));
const README = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const cards = async (names) => Promise.all(names.map(getCard));
const keys = (list) => list.map((c) => c.key);
const entry = (key) => CONCEPTS.find((c) => c.key === key);

// One block per concept: entry valid, routes positive, no false route, verbatim quotes, example card exists.
const CASES = [
  {
    key: "x-is-zero",
    positive: ["If I cast Fireball with Omniscience out, what is X?", ["Fireball", "Omniscience"]],
    negative: ["I cast Fireball for X equals 5 paying all the mana, can they respond?", ["Fireball"]],
  },
  {
    key: "replacement-order",
    positive: ["I have Doubling Season and Hardened Scales, a creature would get one counter, which applies first?", ["Doubling Season", "Hardened Scales"]],
    negative: ["Does Hardened Scales work on a creature that enters with no counters?", ["Hardened Scales"]],
  },
  {
    key: "locked-on-resolution",
    positive: ["Overwhelming Stampede resolved, then I played another creature, does it get the bonus too?", ["Overwhelming Stampede"]],
    negative: ["Can I cast Overwhelming Stampede during combat?", ["Overwhelming Stampede"]],
  },
  {
    key: "cast-triggers",
    positive: ["If they counter my Lightning Bolt, do I still get the Young Pyromancer token?", ["Young Pyromancer", "Lightning Bolt"]],
    negative: ["Does Young Pyromancer's token have haste?", ["Young Pyromancer"]],
  },
  {
    key: "what-copies-keep",
    positive: ["My Clone copies their creature that has three +1/+1 counters, does my Clone get the counters?", ["Clone"]],
    negative: ["Can I cast Clone at instant speed?", ["Clone"]],
  },
  {
    key: "casting-steps",
    positive: ["They cast Village Rites sacrificing their creature, can I respond by exiling the creature before it's sacrificed?", ["Village Rites"]],
    negative: ["How many cards does Village Rites draw?", ["Village Rites"]],
  },
];

for (const c of CASES) {
  test(`${c.key}: entry valid`, () => {
    const e = entry(c.key);
    assert.ok(e, `no ${c.key} entry`);
    assert.ok(e.cites.length > 0);
    for (const id of e.cites) assert.ok(RULES.has(id), `${c.key} cites unknown ${id}`);
    assert.ok(e.steps.length >= 2, "needs steps a player can follow");
  });
  test(`${c.key}: routes positive`, async () => {
    const got = matchConcepts(c.positive[0], await cards(c.positive[1]));
    assert.equal(got[0]?.key, c.key, `got ${keys(got)}`);
  });
  test(`${c.key}: no false route`, async () => {
    const got = matchConcepts(c.negative[0], await cards(c.negative[1]));
    assert.ok(!keys(got).includes(c.key), `${c.key} fired on a question it should not`);
  });
  test(`${c.key}: quotes are verbatim`, async () => {
    const ev = await answerEvidence(c.positive[0], c.positive[1]);
    const con = ev.concepts.find((x) => x.key === c.key);
    assert.ok(con, `answerEvidence did not return ${c.key}`);
    assert.ok(con.rules.length === entry(c.key).cites.length);
    for (const r of con.rules) assert.equal(r.text, RULES.get(r.id), `${r.id} is not the rules text`);
  });
  test(`${c.key}: example card exists`, () => {
    const e = entry(c.key);
    for (const n of e.example.cards) assert.ok(NAMES.has(n), `unknown card ${n}`);
  });
}

test("engine: rejects unknown rule id", () => {
  const bad = [{ key: "bad", title: "t", steps: ["a", "b"], cites: ["CR 999.9z"], example: { cards: ["Fireball"], text: "x" }, route: { question: ["x"] } }];
  assert.throws(() => loadConcepts(bad), /CR 999\.9z/);
});

test("engine: answerEvidence returns concepts", async () => {
  const ev = await answerEvidence("Does Lightning Bolt kill a 3 toughness creature?", ["Lightning Bolt"]);
  assert.ok(Array.isArray(ev.concepts));
  assert.ok(ev.concepts.length <= 2);
  const many = await answerEvidence("If I cast Fireball with Omniscience for free, what is X, and can they respond while I pay?", ["Fireball", "Omniscience"]);
  assert.ok(many.concepts.length <= 2);
});

test("docs: README lists every concept", () => {
  for (const c of CONCEPTS) assert.match(README, new RegExp(`\\| \`${c.key}\` \\|`), `README concepts table lacks ${c.key}`);
});
