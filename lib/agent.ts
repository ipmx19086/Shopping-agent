// The shopping agent: search the stores, keep the ones the shopper picked,
// and rank everything by value (trusted rating per rupee).
import type { Offer, SearchResult } from "./types.ts";
import { STORES, storeName } from "./stores.ts";
import { bestPerStore, rank } from "./rank.ts";
import * as serper from "./providers/serper.ts";
import * as serpapi from "./providers/serpapi.ts";
import * as demo from "./providers/demo.ts";
import { type Audience, fits, withAudience } from "./audience.ts";

export type Provider = SearchResult["provider"];

export function provider(): Provider {
  if (process.env.SERPER_API_KEY) return "serper";
  if (process.env.SERPAPI_API_KEY) return "serpapi";
  return "demo";
}

async function shop(q: string, p: Provider): Promise<Offer[]> {
  if (p === "serper") return serper.shopping(q);
  if (p === "serpapi") return serpapi.shopping(q);
  return demo.shopping(q);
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
  if (opts.deep && p !== "demo") {
    const thin = stores.filter((id) => offers.filter((o) => o.store === id).length < 2);
    const extra = await Promise.allSettled(thin.map((id) => shop(`${query} ${storeName(id)}`, p)));
    used += thin.length;
    for (const e of extra) if (e.status === "fulfilled") offers = offers.concat(e.value);
  }

  // Same listing can come back twice; keep one per link.
  const seen = new Set<string>();
  offers = offers.filter((o) => o.link && !seen.has(o.link) && seen.add(o.link));

  const results = rank(offers.filter((o) => stores.includes(o.store) && fits(o.title, audience)), opts);
  const missing = stores.filter((id) => !results.some((r) => r.store === id)).map(storeName);
  return {
    query,
    provider: p,
    best: results[0] ?? null,
    results,
    bestPerStore: bestPerStore(results),
    searchesUsed: used,
    note: [
      p === "demo" ? "Demo mode: these are sample listings, not real prices. Add a free search key to see live results." : "",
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
