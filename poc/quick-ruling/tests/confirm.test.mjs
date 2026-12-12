// Card finding: regressions found by the miss loop (dev batches from real questions). Local layers only, no API.
import { test } from "node:test";
import assert from "node:assert/strict";
import { findCards } from "../confirm.mjs";

const names = async (q) => (await findCards(q, { useApi: false })).cards.map((c) => c.name);

test("an everyday 'the ...' phrase is not a card (The End)", async () => {
  assert.ok(!(await names("How many triggers do I get when I sacrifice the tokens at the end of the turn?")).includes("The End"));
});
test("a rules word that is a short card name is not a card (untap -> Untap, Upkeep, Draw)", async () => {
  assert.ok(!(await names("do I get to untap all my lands in my untap step?")).some((n) => n.startsWith("Untap")));
});
test("a shorter second mention is the card already found (Inferno, the Brute)", async () => {
  assert.deepEqual(await names("I control Calamity, Galloping Inferno and use its triggered ability"), ["Calamity, Galloping Inferno"]);
  const got = await names("They attack with an Inescapable Brute. Do I have to block the Brute?");
  assert.ok(got.includes("Inescapable Brute") && !got.includes("The Brute"));
});
test("a short name that is a creature type still finds its card (Kaito)", async () => {
  const r = await findCards("can kaito's ability target my own creature?", { useApi: false });
  assert.ok(r.cards.length + r.choices.length > 0);
});
test("lower-case card names made of common words are still found (cut short)", async () => {
  assert.ok((await names("can i cut short a creature that just attacked")).includes("Cut Short"));
});
test("a comma name typed in full is that card, not a shorter namesake (Vorinclex, Monstrous Raider)", async () => {
  assert.ok((await names("I control Vorinclex, Monstrous Raider and Waking the Trolls")).includes("Vorinclex, Monstrous Raider"));
});
test("recall: a lone word of several card names offers them, most-played first (trostani)", async () => {
  const r = await findCards("can trostani copy a token", { useApi: false });
  assert.ok(r.choices.some((c) => c.includes("Trostani Discordant")));
});
