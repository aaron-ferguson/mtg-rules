#!/usr/bin/env node
/**
 * mtg-rules MCP server (stdio).
 * Tools: get_rule, search_rules, define, get_keyword, related, toc, get_infraction, check_ruling_scope, get_card.
 * Prompt: judge_ruling.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { RulesData } from "./data.js";
import { getCard } from "./scryfall.js";
import * as T from "./tools.js";

const data = new RulesData();
const server = new McpServer({ name: "mtg-rules", version: "0.1.0" });
const text = (t: string) => ({ content: [{ type: "text" as const, text: t }] });
const RO = { readOnlyHint: true, openWorldHint: false };
const relSchema = z.enum(["regular", "competitive", "professional", "any"]);

server.registerTool(
  "get_rule",
  {
    title: "Get rule text",
    description:
      "Exact, verbatim text of a rule by citation id, with source and effective date. Accepts CR numbers ('702.19c', 'CR 613', 'CR section 5'), MTR/IPG sections ('MTR 3.4', 'IPG 2.1', 'MTR B' for appendices), JAR ids ('JAR Common Issues: missed-trigger'). A CR rule or numbered subrule returns all its lettered subrules unless include_children=false. Rule numbers can shift when Wizards inserts rules: for a citation taken from an older source, pass as_of (the date of the rules it was written under, e.g. '2026-08-07') and the old number is translated to the current one. Without as_of, ids that were renumbered carry a note.",
    inputSchema: {
      id: z.string(),
      include_children: z.boolean().optional(),
      as_of: z.string().optional().describe("Date of the rules version the citation comes from (YYYY-MM-DD)"),
    },
    annotations: RO,
  },
  async ({ id, include_children, as_of }) => text(T.getRule(data, id, include_children ?? true, as_of)),
);

server.registerTool(
  "search_rules",
  {
    title: "Search rules",
    description:
      "Ranked search across the Comprehensive Rules, glossary, Tournament Rules (MTR), Infraction Procedure Guide (IPG) and Judging at Regular REL (JAR). Understands player phrasing ('summoning sickness', 'drew an extra card'). Set rel to rank the right policy document first (regular → JAR, competitive → IPG). Returns ids + snippets; use get_rule for full text.",
    inputSchema: {
      query: z.string(),
      doc: z.enum(["CR", "MTR", "IPG", "JAR", "glossary"]).optional(),
      rel: relSchema.optional(),
      limit: z.number().int().min(1).max(25).optional(),
    },
    annotations: RO,
  },
  async ({ query, doc, rel, limit }) => text(T.searchRules(data, query, { doc, rel, limit })),
);

server.registerTool(
  "define",
  {
    title: "Glossary definition",
    description: "Comprehensive Rules glossary definition of a term (e.g. 'mana value', 'permanent', 'APNAP'), with the rules it points to.",
    inputSchema: { term: z.string() },
    annotations: RO,
  },
  async ({ term }) => text(T.define(data, term)),
);

server.registerTool(
  "get_keyword",
  {
    title: "Keyword rules",
    description: "Full rules for a keyword ability (CR 702: trample, ward, cascade…) or keyword action (CR 701: scry, sacrifice, investigate…).",
    inputSchema: { name: z.string() },
    annotations: RO,
  },
  async ({ name }) => text(T.getKeyword(data, name)),
);

server.registerTool(
  "related",
  {
    title: "Related rules",
    description: "Cross-references for a rule id: rules it cites, rules citing it, its parent rule, matching CR↔tournament-policy bridges, and judge situations that use it.",
    inputSchema: { id: z.string() },
    annotations: RO,
  },
  async ({ id }) => text(T.related(data, id)),
);

server.registerTool(
  "toc",
  {
    title: "Table of contents",
    description:
      "Browse structure with one-line summaries. No args: list documents. doc=CR|MTR|IPG|JAR|glossary. section: CR section digit ('7') or rule ('702'), MTR/IPG section ('3').",
    inputSchema: { doc: z.string().optional(), section: z.string().optional() },
    annotations: RO,
  },
  async ({ doc, section }) => text(T.toc(data, doc ?? "", section ?? "")),
);

server.registerTool(
  "get_infraction",
  {
    title: "Judge: identify infraction and remedy",
    description:
      "For a judge call: matches a described situation (e.g. 'player drew an extra card', 'forgot a trigger') to the remedy document for the event's REL — JAR at Regular REL (casual events), IPG at Competitive/Professional — and returns that text plus related MTR and CR rules. Default rel=regular.",
    inputSchema: { situation: z.string(), rel: relSchema.optional(), include_text: z.boolean().optional() },
    annotations: RO,
  },
  async ({ situation, rel, include_text }) => text(T.getInfraction(data, situation, rel ?? "regular", include_text ?? true)),
);

server.registerTool(
  "check_ruling_scope",
  {
    title: "Judge: check a ruling's consequences fit the REL",
    description:
      "Checks a drafted ruling before it is shown: are the proposed consequences allowed at this REL? Regular REL: no IPG penalties (no Warnings, no Match Loss); a Game Loss only for repeated unwanted behaviour (JAR); Disqualification only for Serious Problems (JAR). Competitive/Professional: the IPG base penalty for each cited infraction must be stated, and other penalties explained. Returns OK or a list of issues.",
    inputSchema: { ruling: z.string(), rel: relSchema },
    annotations: RO,
  },
  async ({ ruling, rel }) => text(T.checkRulingScope(data, ruling, rel)),
);

server.registerTool(
  "get_card",
  {
    title: "Card Oracle text and rulings (Scryfall)",
    description: "Current Oracle text, type, stats, format legality and official rulings for a card by (fuzzy) name, from the Scryfall API. Use for card-interaction questions.",
    inputSchema: { name: z.string(), set: z.string().optional(), include_rulings: z.boolean().optional() },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async ({ name, set, include_rulings }) => {
    try {
      return text(await getCard(name, { set, rulings: include_rulings ?? true }));
    } catch (e) {
      return { ...text(`Card lookup failed: ${(e as Error).message}`), isError: true };
    }
  },
);

server.registerPrompt(
  "judge_ruling",
  {
    title: "Judge ruling",
    description: "Step-by-step procedure for producing a cited ruling for a judge call at a given REL.",
    argsSchema: { situation: z.string(), rel: z.string().optional() },
  },
  ({ situation, rel }) => ({
    messages: [{ role: "user", content: { type: "text", text: T.JUDGE_PROMPT(situation, rel ?? "") } }],
  }),
);

await server.connect(new StdioServerTransport());
