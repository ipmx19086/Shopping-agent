// The shopping agent: search the stores, keep the ones the shopper picked,
// and rank everything by value (trusted rating per rupee).
import type { Offer, SearchResult } from "./types.ts";
import { STORES, storeName, storeSearch, storesInQuery } from "./stores.ts";
import { bestPerStore, rank } from "./rank.ts";
import * as serper from "./providers/serper.ts";
import * as serpapi from "./providers/serpapi.ts";
import { type Audience, fits, withAudience } from "./audience.ts";
import { askedBrand, checked, itemTest, isBrand, isStyleWords, fromTitle, withoutSize } from "./details.ts";
import { readTitles } from "./providers/gemini.ts";
import type { Scored } from "./types.ts";

const MIN_SAME_ITEM = 5;
export const THIN = 6; // fewer listings than this from a store means ask again

// Titles Gemini has already read, so repeat searches don't spend its allowance.
const readBefore = new Map<string, Record<string, unknown>>();

// Uniform details for each listing, taken only from its own title.
async function describe(list: Scored[], brand: string | null = null): Promise<string> {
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
    // The brand the shopper asked for, spelled the usual way, when the listing
    // is from it ("Very Sexy Bombshell … Victoria's Secret" → Victoria's Secret).
    if (brand && isBrand({ title: o.title, storeName: o.storeName, brand: d.brand }, brand)) d.brand = brand;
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

export type SearchOpts = { stores?: string[]; maxPrice?: number; minRating?: number; audience?: Audience };

export async function search(typed: string, opts: SearchOpts = {}): Promise<SearchResult> {
  const p = provider();
  const audience = opts.audience ?? "any";
  // "hoodie from myntra": search only Myntra, for "hoodie".
  const named = storesInQuery(typed);
  const words = named.ids.length ? named.rest : typed;
  const query = withAudience(words, audience);
  const stores = named.ids.length ? named.ids : opts.stores?.length ? opts.stores : STORES.filter((s) => s.default).map((s) => s.id);
  const direct = p === "serpapi" ? stores.filter((id) => DIRECT[id]) : [];
  // Stores reached only through Google Shopping. A store named in the search
  // gets its own Google search ("hoodie myntra") from the start.
  const viaGoogle = stores.filter((id) => !direct.includes(id));
  const upfront = named.ids.length ? viaGoogle.slice(0, 2) : [];
  const sources: Record<string, string> = {};
  const [google, ...runs] = await Promise.allSettled([
    shop(query, p),
    ...direct.map((id) => cached(`serpapi:${id}:${norm(query)}`, () => DIRECT[id](query), p)),
    ...upfront.map((id) => shop(`${query} ${storeName(id)}`, p)),
  ]);
  if (google.status === "rejected") throw google.reason; // key or allowance problems surface here
  const directRuns = runs.slice(0, direct.length);
  const storeRuns = runs.slice(direct.length);
  let used = 1 + direct.length + upfront.length;
  sources.google = `${google.value.length} listings`;
  let fromGoogle = google.value.slice();
  upfront.forEach((id, i) => {
    const r = storeRuns[i];
    const got = r.status === "fulfilled" ? r.value : [];
    fromGoogle = fromGoogle.concat(got);
    sources[`google + ${storeName(id)}`] = r.status === "fulfilled" ? `${got.filter((o) => o.store === id).length} ${storeName(id)} listings` : "failed";
  });
  // Google Shopping's top 40 mixes every seller, so a chosen store can come
  // back with few listings. Ask again with the store's name (up to 2 stores).
  const thin = viaGoogle.filter((id) => !upfront.includes(id) && fromGoogle.filter((o) => o.store === id).length < THIN).slice(0, 2);
  if (thin.length) {
    const extra = await Promise.allSettled(thin.map((id) => shop(`${query} ${storeName(id)}`, p)));
    used += thin.length;
    thin.forEach((id, i) => {
      const r = extra[i];
      const got = r.status === "fulfilled" ? r.value : [];
      fromGoogle = fromGoogle.concat(got);
      sources[`google + ${storeName(id)}`] = r.status === "fulfilled" ? `${got.filter((o) => o.store === id).length} ${storeName(id)} listings` : "failed";
    });
  }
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
    fromGoogle
      .filter((o) => !covered.has(o.store))
      .map((o) => {
        const s = storeSearch(o.store, o.title);
        return s ? { ...o, link: s, linkKind: "store-search" as const } : o;
      }),
  );

  // Same listing can come back twice; keep one per link.
  const seen = new Set<string>();
  offers = offers.filter((o) => o.link && !seen.has(o.link) && seen.add(o.link));

  // A brand named in the search ("victoria secret bra") narrows the results
  // to that brand, and the brand's own store counts as a chosen store.
  const seenBrands = new Map<string, { name: string; count: number; ownStore?: boolean }>();
  const note1 = (name: string | null | undefined, ownStore = false) => {
    if (!name) return;
    const k = name.toLowerCase();
    const c = seenBrands.get(k) ?? { name, count: 0, ownStore };
    c.count++;
    c.ownStore ||= ownStore;
    seenBrands.set(k, c);
  };
  for (const o of offers) {
    note1(o.storeBrand ?? fromTitle(o.title).brand);
    if (o.store === "other") note1(o.storeName, true);
  }
  const brand = askedBrand(words, [...seenBrands.values()]);
  const ownStore = (o: Offer) => !!brand && o.store === "other" && isBrand({ title: "", storeName: o.storeName }, brand);

  const atStores = offers.filter((o) => stores.includes(o.store) || ownStore(o));
  let pool = atStores.filter((o) => fits(o.title, audience));
  let brandNote = "";
  if (brand) {
    const only = pool.filter((o) => isBrand({ title: o.title, storeName: o.storeName, brand: o.storeBrand ?? fromTitle(o.title).brand }, brand));
    if (only.length) pool = only;
    else brandNote = `No ${brand} listings came back from the stores searched, so these are similar items from other brands.`;
  }
  // Keep to the kind of item asked for (a turtleneck sweater isn't a trench
  // coat), when enough listings are that item.
  const isItem = itemTest(words);
  if (isItem) {
    const same = pool.filter((o) => isItem(o.title));
    if (same.length >= MIN_SAME_ITEM) pool = same;
  }
  const forAudience = mergeSizes(pool);
  const otherStores: Record<string, number> = {};
  for (const o of offers) if (!stores.includes(o.store) && !ownStore(o)) otherStores[o.storeName || "unknown"] = (otherStores[o.storeName || "unknown"] ?? 0) + 1;
  const ranked = rank(forAudience, opts);
  const how = await describe(ranked, brand && !brandNote ? brand : null);
  // Every listing goes to the page; its filters (and "best 3 per brand") work there.
  const results = ranked;
  const missing = stores.filter((id) => !results.some((r) => r.store === id)).map(storeName);
  return {
    query,
    provider: p,
    best: results[0] ?? null,
    results,
    bestPerStore: bestPerStore(results),
    searchesUsed: used,
    storesNamed: named.ids.length ? named.ids : undefined,
    brand: brand && !brandNote ? brand : undefined,
    stats: { found: offers.length, atChosenStores: atStores.length, forAudience: forAudience.length, otherStores, details: how, sources, rawSample: p === "serpapi" ? serpapi.lastSample : undefined },
    note: [
      brandNote,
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
