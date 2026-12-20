// The shopping agent: search the stores, keep the ones the shopper picked,
// and rank everything by value (trusted rating per rupee).
import type { Offer, SearchResult } from "./types.ts";
import { STORES, storeName } from "./stores.ts";
import { bestPerStore, rank } from "./rank.ts";
import * as serper from "./providers/serper.ts";
import * as serpapi from "./providers/serpapi.ts";
import { type Audience, fits, withAudience } from "./audience.ts";
import { checked, fromTitle, withoutSize } from "./details.ts";
import { readTitles } from "./providers/gemini.ts";
import type { Scored } from "./types.ts";

export const PER_BRAND = 3;

// Uniform details for each listing, taken only from its own title.
async function describe(list: Scored[]): Promise<string> {
  const rules = list.map((o) => fromTitle(o.title));
  let ai: Record<string, unknown>[] = [];
  let how = "title rules";
  if (process.env.GEMINI_API_KEY && list.length) {
    try {
      ai = await readTitles(list.slice(0, 40).map((o) => o.title));
      how = `title rules + Gemini (${ai.length} of ${Math.min(list.length, 40)} read)`;
    } catch (e) {
      how = `title rules (Gemini failed: ${(e as Error).message.slice(0, 160)})`;
    }
  }
  list.forEach((o, i) => {
    const d = ai[i] ? checked(o.title, ai[i] as any, rules[i]) : rules[i];
    if (o.sizes && o.sizes.length > 1) d.size = o.sizes.join(", ");
    o.details = d;
  });
  return how;
}

// One listing per product: "Tank Top (S)" and "Tank Top (XXL)" at the same
// store and price become one row that lists both sizes.
function mergeSizes(list: Offer[]): Offer[] {
  const byKey = new Map<string, Offer>();
  for (const o of list) {
    const key = `${o.store}|${o.price}|${withoutSize(o.title)}`;
    const size = fromTitle(o.title).size;
    const first = byKey.get(key);
    if (!first) {
      byKey.set(key, { ...o, sizes: size ? [size] : [] });
    } else if (size && !first.sizes!.includes(size)) {
      first.sizes!.push(size);
      if ((o.reviews ?? 0) > (first.reviews ?? 0)) Object.assign(first, { rating: o.rating, reviews: o.reviews });
    }
  }
  return [...byKey.values()];
}

// Google Shopping often returns many listings of one brand. Keep the best
// few of each so the list compares brands; the best pick is unaffected.
function spread(list: Scored[]): { shown: Scored[]; hidden: number } {
  const count: Record<string, number> = {};
  const shown = list.filter((o) => {
    const b = (o.details?.brand ?? "").toLowerCase();
    if (!b) return true;
    count[b] = (count[b] ?? 0) + 1;
    return count[b] <= PER_BRAND;
  });
  return { shown, hidden: list.length - shown.length };
}

export type Provider = SearchResult["provider"];

export class SetupError extends Error {}

// Live data only: a missing key is an error, never made-up results.
export function provider(): Provider {
  if (process.env.SERPER_API_KEY?.trim()) return "serper";
  if (process.env.SERPAPI_API_KEY?.trim()) return "serpapi";
  throw new SetupError("Live search isn't connected: this deployment can't see SERPAPI_API_KEY or SERPER_API_KEY. Add one in Vercel → Settings → Environment Variables (tick Production), then redeploy.");
}

// Same search within an hour is served from memory, so trial users repeating
// a search don't spend the free monthly allowance twice.
const CACHE = new Map<string, { at: number; offers: Offer[] }>();
const HOUR = 3600_000;

async function shop(q: string, p: Provider): Promise<Offer[]> {
  const key = `${p}:${q.toLowerCase().trim()}`;
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < HOUR) return hit.offers;
  try {
    const offers = p === "serper" ? await serper.shopping(q) : await serpapi.shopping(q);
    if (CACHE.size > 500) CACHE.clear();
    CACHE.set(key, { at: Date.now(), offers });
    return offers;
  } catch (e) {
    const m = (e as Error).message;
    if (/\b(401|403)\b|invalid api key|unauthor/i.test(m)) throw new SetupError(`The ${p === "serper" ? "Serper" : "SerpApi"} key was refused. Check the key in Vercel and redeploy.`);
    if (/\b429\b|run out|limit|quota|credits/i.test(m)) throw new Error("Today's free search allowance is used up. Please try again later.");
    throw e;
  }
}

export type SearchOpts = { stores?: string[]; maxPrice?: number; minRating?: number; deep?: boolean; audience?: Audience };

export async function search(typed: string, opts: SearchOpts = {}): Promise<SearchResult> {
  const p = provider();
  const audience = opts.audience ?? "any";
  const query = withAudience(typed, audience);
  const stores = opts.stores?.length ? opts.stores : STORES.filter((s) => s.default).map((s) => s.id);
  let used = 1;
  let offers = await shop(query, p);

  // Google Shopping leans toward big sellers. If a chosen store came back thin,
  // ask again with the store's name in the query (one extra search per store).
  if (opts.deep) {
    const thin = stores.filter((id) => offers.filter((o) => o.store === id).length < 2);
    const extra = await Promise.allSettled(thin.map((id) => shop(`${query} ${storeName(id)}`, p)));
    used += thin.length;
    for (const e of extra) if (e.status === "fulfilled") offers = offers.concat(e.value);
  }

  // Same listing can come back twice; keep one per link.
  const seen = new Set<string>();
  offers = offers.filter((o) => o.link && !seen.has(o.link) && seen.add(o.link));

  const atStores = offers.filter((o) => stores.includes(o.store));
  const forAudience = mergeSizes(atStores.filter((o) => fits(o.title, audience)));
  const otherStores: Record<string, number> = {};
  for (const o of offers) if (!stores.includes(o.store)) otherStores[o.storeName || "unknown"] = (otherStores[o.storeName || "unknown"] ?? 0) + 1;
  const ranked = rank(forAudience, opts);
  const how = await describe(ranked);
  const { shown: results, hidden } = spread(ranked);
  const missing = stores.filter((id) => !results.some((r) => r.store === id)).map(storeName);
  return {
    query,
    provider: p,
    best: results[0] ?? null,
    results,
    bestPerStore: bestPerStore(results),
    searchesUsed: used,
    hiddenByBrand: hidden,
    stats: { found: offers.length, atChosenStores: atStores.length, forAudience: forAudience.length, otherStores, details: how },
    note: [
      missing.length ? `No listings found on ${missing.join(", ")} for this search.` : "",
    ].filter(Boolean).join(" "),
  };
}

export async function lookalikes(imageUrl: string): Promise<Offer[]> {
  const p = provider();
  if (p === "serper") return serper.lens(imageUrl);
  if (p === "serpapi") return serpapi.lens(imageUrl);
  return [];
}
