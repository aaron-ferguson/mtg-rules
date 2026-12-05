import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { RulesData, Rel } from "../data.js";
import * as T from "../tools.js";
import { getCard } from "../scryfall.js";

const d = new RulesData();

test("ids normalize across documents", () => {
  assert.equal(d.normalizeId("702.19c"), "CR 702.19c");
  assert.equal(d.normalizeId("cr 613"), "CR 613");
  assert.equal(d.normalizeId("IPG 2.1"), "IPG 2.1");
  assert.equal(d.normalizeId("mtr 3.4"), "MTR 3.4");
  assert.equal(d.normalizeId("MTR appendix B"), "MTR B");
  assert.equal(d.normalizeId("nonsense"), null);
});

test("get_rule returns verbatim text, children and citation", () => {
  const out = T.getRule(d, "702.19");
  assert.match(out, /\*\*702\.19a\*\* Trample is a static ability/);
  assert.match(out, /\*\*702\.19g\*\*/);
  assert.match(out, /effective/);
  const one = T.getRule(d, "702.19c", false);
  assert.doesNotMatch(one, /702\.19d/);
});

test("old citations follow recorded renumberings", () => {
  // 2026-11-06 inserted rule 713: Taking Shortcuts moved 732 -> 733, Day and Night 731 -> 732
  const old = T.getRule(d, "CR 732.4", false, "2026-08-07");
  assert.match(old, /Renumbered:\*\* CR 732\.4 as cited under the rules of 2026-08-07 is now \*\*CR 733\.4\*\*/);
  assert.match(old, /\*\*733\.4\.\*\* If a loop/);
  // a citation made after the change is left alone
  assert.doesNotMatch(T.getRule(d, "CR 732", false, "2026-12-01"), /Renumbered/);
  // no date: current meaning plus a warning about the old one
  const cur = T.getRule(d, "CR 732", false);
  assert.match(cur, /Before then, CR 732 held the text that is now \*\*CR 733\*\* \(Taking Shortcuts\)/);
  // ids that no longer exist are followed without a date (re-split file chunks)
  assert.match(T.getRule(d, "CR 712.9-20", false), /now \*\*CR 712\*\*/);
});

test("glossary and keywords", () => {
  assert.match(T.define(d, "mana value"), /Mana Value/i);
  assert.match(T.getKeyword(d, "ward"), /702\.\d+a\*\* Ward/);
  assert.match(T.getKeyword(d, "scry"), /keyword action/);
});

test("related follows xrefs both ways", () => {
  const out = T.related(d, "CR 702.19b");
  assert.match(out, /Cited by/);
});

test("toc browses documents", () => {
  assert.match(T.toc(d), /CR/);
  assert.match(T.toc(d, "CR", "7"), /Keyword Abilities/);
  assert.match(T.toc(d, "IPG"), /Game Play Errors/);
});

test("get_infraction respects REL", () => {
  const reg = T.getInfraction(d, "player forgot their upkeep trigger", "regular");
  assert.match(reg, /JAR Common Issues: missed-trigger/);
  assert.match(reg, /not applied at Regular REL/);
  const comp = T.getInfraction(d, "player forgot their upkeep trigger", "competitive");
  assert.match(comp, /### IPG 2\.1/);
});

test("scenario regression: expected citations appear in top search results", () => {
  const root = d.root;
  const { scenarios } = JSON.parse(readFileSync(join(root, "tests", "scenarios.json"), "utf8"));
  const misses: string[] = [];
  for (const s of scenarios) {
    const hits = d.search(s.query, { rel: s.rel as Rel, limit: 10 }).map((h) => h.record.id);
    const ok = s.expect_any.some((e: string) => hits.includes(e) || hits.some((h) => h.startsWith(e) && /[a-z]$/.test(h.slice(e.length))));
    if (!ok) misses.push(`${s.id} "${s.query}" expected ${s.expect_any.join("|")} got ${hits.slice(0, 5).join(", ")}`);
  }
  const rate = 1 - misses.length / scenarios.length;
  console.log(`scenario hit rate: ${(rate * 100).toFixed(0)}% (${scenarios.length - misses.length}/${scenarios.length})`);
  for (const m of misses) console.log("  miss:", m);
  assert.ok(rate >= 0.85, `scenario hit rate ${rate} below 0.85`);
});

test("scryfall client formats card + rulings (mocked)", async () => {
  const calls: string[] = [];
  const fake = async (url: string) => {
    calls.push(url);
    const body = url.includes("/rulings")
      ? { data: [{ published_at: "2020-01-01", source: "wotc", comment: "A ruling." }] }
      : {
          name: "Test Card",
          mana_cost: "{1}{G}",
          type_line: "Creature — Elf",
          oracle_text: "Trample",
          power: "2",
          toughness: "2",
          keywords: ["Trample"],
          legalities: { modern: "legal", standard: "not_legal" },
          rulings_uri: "https://api.scryfall.com/cards/x/rulings",
          scryfall_uri: "https://scryfall.com/card/x",
        };
    return new Response(JSON.stringify(body), { status: 200 });
  };
  const out = await getCard("test card mock", {}, fake as any);
  assert.match(out, /# Test Card/);
  assert.match(out, /Trample/);
  assert.match(out, /A ruling\./);
  assert.match(out, /Legal in: modern/);
  assert.ok(calls[0].includes("fuzzy=test+card+mock"));
});
