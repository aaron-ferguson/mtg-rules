/**
 * Minimal Scryfall client: Oracle text + official rulings for a card name.
 * https://scryfall.com/docs/api — requires a User-Agent and Accept header, asks for <= 10 req/s.
 */

const API = "https://api.scryfall.com";
const HEADERS = { "User-Agent": "mtg-rules-mcp/0.1", Accept: "application/json" };
const cache = new Map<string, { at: number; value: string }>();
const TTL_MS = 6 * 60 * 60 * 1000;
let lastRequest = 0;

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

async function get(url: string, fetcher: Fetcher): Promise<any> {
  const wait = lastRequest + 120 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequest = Date.now();
  const res = await fetcher(url, { headers: HEADERS });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.details ?? `${res.status} ${res.statusText}`;
    throw new Error(`Scryfall: ${msg}`);
  }
  return body;
}

function face(f: any): string {
  const lines = [`**${f.name}** ${f.mana_cost ?? ""}`.trim(), f.type_line];
  if (f.oracle_text) lines.push(f.oracle_text);
  if (f.power !== undefined) lines.push(`${f.power}/${f.toughness}`);
  if (f.loyalty !== undefined) lines.push(`Loyalty: ${f.loyalty}`);
  if (f.defense !== undefined) lines.push(`Defense: ${f.defense}`);
  return lines.filter(Boolean).join("\n");
}

export async function getCard(
  name: string,
  opts: { rulings?: boolean; set?: string } = {},
  fetcher: Fetcher = fetch,
): Promise<string> {
  const key = `${name.toLowerCase()}|${opts.set ?? ""}|${opts.rulings !== false}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;

  const q = new URLSearchParams({ fuzzy: name });
  if (opts.set) q.set("set", opts.set);
  const card = await get(`${API}/cards/named?${q}`, fetcher);
  const parts: string[] = [];
  if (card.card_faces && !card.oracle_text) {
    parts.push(`# ${card.name} (${card.layout})`);
    for (const f of card.card_faces) parts.push(face(f));
  } else {
    parts.push(`# ${card.name}`);
    parts.push(face(card));
  }
  if (card.keywords?.length) parts.push(`Keywords: ${card.keywords.join(", ")}`);
  const legal = Object.entries(card.legalities ?? {})
    .filter(([, v]) => v !== "not_legal")
    .map(([k, v]) => (v === "legal" ? k : `${k} (${v})`));
  if (legal.length) parts.push(`Legal in: ${legal.join(", ")}`);
  if (opts.rulings !== false && card.rulings_uri) {
    const r = await get(card.rulings_uri, fetcher);
    const rulings = (r.data ?? []) as { published_at: string; comment: string; source: string }[];
    if (rulings.length) {
      parts.push(`## Official rulings (${rulings.length})`);
      for (const x of rulings) parts.push(`- ${x.published_at} (${x.source}): ${x.comment}`);
    } else {
      parts.push("No official rulings.");
    }
  }
  parts.push(`Source: Scryfall (${card.scryfall_uri ?? "scryfall.com"}). Oracle text is the authoritative card wording (CR 108.1).`);
  const value = parts.join("\n\n");
  cache.set(key, { at: Date.now(), value });
  return value;
}
