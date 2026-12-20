// The shopping agent: search the stores, keep the ones the shopper picked,
// and rank everything by value (trusted rating per rupee).
import type { Offer, SearchResult } from "./types.ts";
import { STORES, storeName, storeSearch } from "./stores.ts";
import { bestPerStore, rank } from "./rank.ts";
import * as serper from "./providers/serper.ts";
import * as serpapi from "./providers/serpapi.ts";
import { type Audience, fits, withAudience } from "./audience.ts";
import { checked, isStyleWords, fromTitle, withoutSize } from "./details.ts";
import { readTitles } from "./providers/gemini.ts";
import type { Scored } from "./types.ts";

export const PER_BRAND = 3;

// Titles Gemini has already read, so repeat searches don't spend its allowance.
const readBefore = new Map<string, Record<string, unknown>>();

// Uniform details for each listing, taken only from its own title.
async function describe(list: Scored[]): Promise<string> {
  const rules = list.map((o) => fromTitle(o.title));
  let how = "title rules";
  const fresh = [...new Set(list.slice(0, 40).map((o) => o.title))].filter((t) => !readBefore.has(t));
  if (process.env.GEMINI_API_KEY && list.length) {
    try {
      if (fresh.length) {
        const ai = await readTitles(fresh);
        if (ai.length === fresh.length) fresh.forEach((t, i) => readBefore.set(t, ai[i] ?? {}));
        if (readBefore.size > 5000) readBefore.clear();
      }
      how = `title rules + Gemini (${fresh.length} new titles read, ${Math.min(list.length, 40) - fresh.length} remembered)`;
    } catch (e) {
      how = `title rules (Gemini failed: ${(e as Error).message.slice(0, 160)})`;
    }
  }
  list.forEach((o, i) => {
    const a = readBefore.get(o.title);
    const d = a ? checked(o.title, a as any, rules[i]) : rules[i];
    // The store's own brand field wins over anything read from the title.
    // Without it the brand comes only from the title, or shows "not listed".
    // Next, the brand at the start of the store's own product URL, used only
    // when the title names no brand and the words aren't style words.
    if (o.storeBrand) d.brand = o.storeBrand;
    else if (!d.brand && o.urlBrand && !isStyleWords(o.urlBrand)) d.brand = o.urlBrand;
    if (o.storeSize && !d.size) d.size = o.storeSize;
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
    const size = o.storeSize ?? fromTitle(o.title).size;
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

async function cached(key: string, run: () => Promise<Offer[]>, p: Provider): Promise<Offer[]> {
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < HOUR) return hit.offers;
  try {
    const offers = await run();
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

const norm = (q: string) => q.toLowerCase().trim();
const shop = (q: string, p: Provider) => cached(`${p}:google:${norm(q)}`, () => (p === "serper" ? serper.shopping(q) : serpapi.shopping(q)), p);

// Stores searched directly (their own titles and product links) when SerpApi
// is the provider. One search each, only for stores the shopper picked.
const DIRECT: Record<string, (q: string) => Promise<Offer[]>> = { amazon: serpapi.amazon, flipkart: serpapi.flipkart };

export type SearchOpts = { stores?: string[]; maxPrice?: number; minRating?: number; deep?: boolean; audience?: Audience };

export async function search(typed: string, opts: SearchOpts = {}): Promise<SearchResult> {
  const p = provider();
  const audience = opts.audience ?? "any";
  const query = withAudience(typed, audience);
  const stores = opts.stores?.length ? opts.stores : STORES.filter((s) => s.default).map((s) => s.id);
  const direct = p === "serpapi" ? stores.filter((id) => DIRECT[id]) : [];
  const sources: Record<string, string> = {};
  const [google, ...directRuns] = await Promise.allSettled([
    shop(query, p),
    ...direct.map((id) => cached(`serpapi:${id}:${norm(query)}`, () => DIRECT[id](query), p)),
  ]);
  if (google.status === "rejected") throw google.reason; // key or allowance problems surface here
  let used = 1 + direct.length;
  sources.google = `${google.value.length} listings`;
  // Keep Google's listing for a store only when its direct search gave nothing.
  const covered = new Set<string>();
  let offers: Offer[] = [];
  direct.forEach((id, i) => {
    const r = directRuns[i];
    if (r.status === "fulfilled" && r.value.length) {
      covered.add(id);
      offers = offers.concat(r.value);
      sources[id] = `${r.value.length} listings (direct)`;
    } else {
      sources[id] = r.status === "rejected" ? `direct search failed: ${String((r.reason as Error)?.message ?? r.reason).slice(0, 140)}` : "direct search found nothing";
    }
  });
  offers = offers.concat(
    google.value
      .filter((o) => !covered.has(o.store))
      .map((o) => {
        const s = storeSearch(o.store, o.title);
        return s ? { ...o, link: s, linkKind: "store-search" as const } : o;
      }),
  );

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
    stats: { found: offers.length, atChosenStores: atStores.length, forAudience: forAudience.length, otherStores, details: how, sources, rawSample: p === "serpapi" ? serpapi.lastSample : undefined },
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
