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

test("REL scoping: every curated situation states a consequence scoped to the REL", () => {
  for (const sit of d.situations) {
    const reg = T.consequenceBlock(d, sit, "regular");
    assert.match(reg, /designed for a stricter environment and don[’']t apply at Regular REL/, sit.key);
    assert.doesNotMatch(reg, /Penalty:|Match Loss|\bWarning\b/, `${sit.key}: IPG penalty leaked into Regular REL`);
    // a Game Loss / Disqualification may only appear as a verbatim quote from the situation's own JAR sections
    for (const line of reg.split("\n").filter((l) => /Game Loss|Disqualification/.test(l)))
      assert.match(line, /\((JAR [^)]+)\)$/, `${sit.key}: unquoted escalation at Regular REL`);
    if (/Disqualification/.test(reg)) assert.ok(sit.regular.includes("JAR Serious Problems"), `${sit.key}: DQ without Serious Problems`);

    const comp = T.consequenceBlock(d, sit, "competitive");
    const pro = T.consequenceBlock(d, sit, "professional");
    for (const id of sit.competitive) {
      const pen = d.byId.get(id)?.penalty;
      if (pen) {
        assert.ok(comp.includes(`Penalty: ${pen}** — ${id}`), `${sit.key}: ${id} penalty missing at Competitive`);
        assert.ok(pro.includes(`Penalty: ${pen}** — ${id}`), `${sit.key}: ${id} penalty missing at Professional`);
      }
    }
    // same IPG penalties at both levels
    assert.equal(comp.replace("Competitive REL", "X"), pro.replace("Professional REL", "X"), sit.key);
    assert.doesNotMatch(comp, /JAR/, `${sit.key}: JAR offered as the Competitive consequence`);
  }
});

test("REL scoping: get_infraction leads with the right document per REL", () => {
  const q = "my opponent drew an extra card";
  const reg = T.getInfraction(d, q, "regular");
  assert.match(reg, /Consequence at Regular REL[\s\S]*No penalty for a first occurrence/);
  assert.match(reg, /repeat a mistake despite multiple reminders[^\n]*Game Loss[^\n]*\(JAR Overview\)/);
  assert.doesNotMatch(reg, /\*\*Penalty:/);
  for (const rel of ["competitive", "professional"] as Rel[]) {
    const out = T.getInfraction(d, q, rel);
    assert.match(out, /\*\*Penalty: Warning\*\* — IPG 2\.3/);
    assert.match(out, new RegExp(`${rel[0].toUpperCase() + rel.slice(1)} REL infraction \\(IPG\\)`));
  }
  // "any" is treated as Regular (the safe default for casual events)
  assert.match(T.getInfraction(d, q, "any"), /Consequence at Regular REL/);
  // serious problems at Regular REL: Disqualification, quoted from the JAR
  assert.match(T.getInfraction(d, "player was caught cheating", "regular"), /Disqualification[^\n]*\(JAR Serious Problems\)/);
});

test("REL scoping: check_ruling_scope flags out-of-scope consequences", () => {
  const issues = (text: string, rel: Rel) => T.checkScope(d, text, rel).filter((i) => i.severity === "error").map((i) => i.message);
  // Regular REL
  assert.deepEqual(issues("Put the extra card back on top (JAR Common Issues: drawing-extra-cards). No penalty; remind the player to count draws.", "regular"), []);
  assert.ok(issues("Issue a Warning for Hidden Card Error (IPG 2.3).", "regular").length);
  assert.ok(issues("The player receives a Match Loss.", "regular").length);
  assert.ok(issues("Give the player a Game Loss for drawing an extra card.", "regular").length);
  assert.deepEqual(issues("They kept stalling after two reminders, so a Game Loss is appropriate (JAR General Unwanted Behaviors).", "regular"), []);
  assert.ok(issues("Disqualify the player.", "regular").length);
  assert.deepEqual(issues("This is cheating: remove the player from the event, a Disqualification (JAR Serious Problems).", "regular"), []);
  // negated or reference-only mentions are not proposals (found by the 2026-12-05 REL eval)
  assert.deepEqual(issues("More than 10 minutes late means the match is forfeited (JAR General Unwanted Behaviors). This is a JAR forfeit, not an IPG Match Loss.", "regular"), []);
  // Competitive / Professional
  for (const rel of ["competitive", "professional"] as Rel[]) {
    assert.deepEqual(issues("Hidden Card Error (IPG 2.3). Penalty: Warning. The opponent reveals the hand and chooses the excess card.", rel), []);
    assert.ok(issues("Hidden Card Error (IPG 2.3). Rewind and shuffle.", rel).length, "base penalty not stated");
  }
  // citing an infraction to rule it out doesn't require its penalty (found by the 2026-12-05 REL eval)
  assert.deepEqual(issues("Staying quiet is not Cheating (IPG 4.8): opponents need not point out triggers they don't control. Missed Trigger (IPG 2.1), No Penalty.", "competitive"), []);
  const warn = T.checkScope(d, "Put the card back (JAR Common Issues: drawing-extra-cards). No penalty.", "competitive");
  assert.ok(warn.some((i) => /No IPG citation/.test(i.message)));
});

test("REL scoping: the JAR sentences quoted for escalation still exist verbatim", () => {
  for (const [k, prefixes] of Object.entries(T.JAR_SCOPE)) {
    const id = k === "always" || k === "JAR Common Issues" ? "JAR Overview" : k;
    for (const p of prefixes) assert.ok(T.sentenceFrom(d.byId.get(id)!.text, p), `JAR changed: "${p}" not found in ${id}; review JAR_SCOPE`);
  }
});

test("REL scoping: judge calls get the curated situation and a consequence for each REL", () => {
  const { scenarios } = JSON.parse(readFileSync(join(d.root, "tests", "rel_scenarios.json"), "utf8"));
  const wrong: string[] = [];
  for (const sc of scenarios) {
    const best = d.matchSituations(sc.situation, 1)[0]?.situation;
    if (best?.key !== sc.expect) { wrong.push(`${sc.id}: matched ${best?.key} not ${sc.expect}`); continue; }
    const reg = T.consequenceBlock(d, best, "regular");
    const want = { "fix-only": /No penalty for a first occurrence/, behaviour: /First occurrence: educate/, serious: /Serious Problem: act as quoted above|Disqualification/ }[sc.regular as "fix-only"];
    if (!want.test(reg)) wrong.push(`${sc.id}: Regular consequence is not ${sc.regular}`);
    for (const rel of ["competitive", "professional"]) {
      const c = T.consequenceBlock(d, best, rel);
      for (const [id, pen] of Object.entries(sc.ipg)) if (!c.includes(`Penalty: ${pen}** — ${id}`)) wrong.push(`${sc.id}: ${rel} missing ${pen} (${id})`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("REL scoping: model-written rulings reviewed on 2026-12-05 pass the scope check", () => {
  // tests/rel_rulings.jsonl: 30 rulings (tests/rel_scenarios.json x 3 RELs), each reviewed by hand as correctly scoped.
  // Guards check_ruling_scope against false positives on real model output.
  const rows = readFileSync(join(d.root, "tests", "rel_rulings.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(rows.length, 30);
  const errors = rows.flatMap((r) => T.checkScope(d, r.ruling, r.rel).filter((i) => i.severity === "error").map((i) => `${r.id}/${r.rel}: ${i.message}`));
  assert.deepEqual(errors, []);
});

test("REL scoping: IPG upgrades and downgrades must be ones the IPG lists, with their condition", () => {
  const all = (text: string) => T.checkScope(d, text, "competitive").map((i) => `${i.severity}: ${i.message}`);
  const errors = (text: string) => all(text).filter((m) => m.startsWith("error"));
  const warnings = (text: string) => all(text).filter((m) => m.startsWith("warning"));
  // allowed upgrade with its condition stated
  assert.deepEqual(all("Tardiness (IPG 3.1), Game Loss as base; the player was not seated 10 minutes into the round, so it is upgraded to a Match Loss."), []);
  assert.deepEqual(all("Missed Trigger (IPG 2.1): No Penalty, upgraded to a Warning because the trigger is usually considered detrimental to its controller."), []);
  assert.deepEqual(all("Unsporting Conduct — Major (IPG 4.2), Match Loss; upgraded to Disqualification because it was done with malicious intent."), []);
  assert.deepEqual(all("Outside Assistance (IPG 3.2): Match Loss, downgraded to a Game Loss because the advice was information available between games."), []);
  assert.deepEqual(all("Looking at Extra Cards (IPG 2.2), Warning. This is the player's third Warning for a Game Play Error, so it becomes a Game Loss."), []);
  // allowed upgrade, condition not stated -> warning
  assert.ok(warnings("Tardiness (IPG 3.1): Game Loss, upgraded to a Match Loss.").length);
  // not an IPG adjustment at all -> error
  assert.ok(errors("Looking at Extra Cards (IPG 2.2): Warning, upgraded to a Match Loss because the opponent was upset.").length);
  assert.ok(errors("Failure to Maintain Game State (IPG 2.6): Warning, upgraded to a Game Loss as the third offense.").length, "IPG 2.6 is never upgraded");
  // Head Judge deviation is explicit in IPG 1.2
  assert.deepEqual(errors("Game Rule Violation (IPG 2.5), Warning. The Head Judge chose to deviate and issued a Game Loss, explaining the standard penalty."), []);
  // the lookup lists the conditions verbatim
  assert.match(T.getInfraction(d, "player arrived late", "competitive"), /Upgrade to Match Loss: "A player not in their seat 10 minutes into the round[^"]*" \(IPG 3\.1\)/);
});
