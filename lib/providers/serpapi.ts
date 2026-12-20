// SerpApi: Google Shopping and Google Lens results. Small free monthly quota.
import type { Offer } from "../types.ts";
import { storeOf } from "../stores.ts";
import { getJSON, num, parsePrice } from "./util.ts";

const get = (params: Record<string, string>) =>
  getJSON("https://serpapi.com/search.json?" + new URLSearchParams({ ...params, api_key: process.env.SERPAPI_API_KEY! }));

export async function shopping(q: string): Promise<Offer[]> {
  const data = await get({ engine: "google_shopping", q, gl: "in", hl: "en", location: "India" });
  return (data.shopping_results ?? []).map((r: any): Offer => ({
    title: r.title,
    storeName: r.source ?? "",
    store: storeOf(r.source ?? ""),
    price: r.extracted_price ?? parsePrice(r.price),
    mrp: num(r.extracted_old_price) ?? parsePrice(r.old_price),
    rating: num(r.rating),
    reviews: num(r.reviews),
    link: r.link ?? r.product_link,
    image: r.thumbnail ?? null,
  }));
}

export async function lens(url: string): Promise<Offer[]> {
  const data = await get({ engine: "google_lens", url, country: "in", hl: "en" });
  return (data.visual_matches ?? []).map((r: any): Offer => ({
    title: r.title,
    storeName: r.source ?? "",
    store: storeOf(r.source ?? r.link ?? ""),
    price: r.price?.extracted_value ?? parsePrice(r.price?.value),
    rating: num(r.rating),
    reviews: num(r.reviews),
    link: r.link,
    image: r.thumbnail ?? null,
  }));
}

// Direct store searches: each store's own titles and product links.
// Field names differ between SerpApi engines, so each value is read from the
// first of its usual names that is present.
const pick = (r: any, ...keys: string[]) => keys.map((k) => k.split(".").reduce((v, p) => v?.[p], r)).find((v) => v != null && v !== "");

// A small copy of the first raw result of each direct search, reported in the
// search stats so field names can be checked against the live response.
export const lastSample: Record<string, unknown> = {};
const trim = (v: any, d = 0): any =>
  typeof v === "string" ? v.slice(0, 80) : Array.isArray(v) ? v.slice(0, 2).map((x) => trim(x, d + 1)) : v && typeof v === "object" && d < 3 ? Object.fromEntries(Object.entries(v).slice(0, 30).map(([k, x]) => [k, trim(x, d + 1)])) : v;

// The store's own brand field, cleaned: "Amazon Brand - INKAST" → "INKAST";
// placeholders such as "Generic" mean no brand is listed.
export function storeBrand(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const b = v.replace(/^amazon brand\s*[-–:]\s*/i, "").replace(/\s+/g, " ").trim();
  return b && !/^(generic|unbranded|no ?brand|none|n\/?a|others?)$/i.test(b) ? b : null;
}

function direct(r: any, store: "amazon" | "flipkart", storeName: string): Offer | null {
  const title = pick(r, "title", "name");
  const link = pick(r, "link_clean", "link", "product_link", "url");
  const price = num(pick(r, "extracted_price", "price.extracted_value", "prices.0.extracted_value", "price.value")) ?? parsePrice(pick(r, "price", "price.raw", "prices.0.raw"));
  if (!title || !link || !/^https:\/\/(www\.)?(amazon\.in|flipkart\.com|dl\.flipkart\.com)\//.test(String(link))) return null;
  if (r.sponsored || r.is_sponsored || r.ad) return null; // ads aren't ranked
  return {
    title: String(title).trim(),
    storeName,
    store,
    price: price ?? 0,
    rating: num(pick(r, "rating.value", "rating.average", "rating.rating", "rating", "average_rating", "stars", "ratings.rating", "ratings.average", "ratings_and_reviews.rating")),
    reviews: num(pick(r, "reviews", "reviews_count", "ratings_count", "ratings_total", "rating_count", "rating.count", "rating.total", "rating.ratings", "rating.reviews", "ratings.count", "ratings_and_reviews.ratings", "ratings_and_reviews.count")),
    storeBrand: storeBrand(r.brand),
    storeSize: typeof r.size === "string" && r.size.trim() ? r.size.trim() : null,
    mrp: num(pick(r, "extracted_old_price", "old_price")),
    link: String(link),
    image: pick(r, "thumbnail", "image", "thumbnails.0") ?? null,
    linkKind: "product",
  };
}

const rows = (data: any): any[] => data.organic_results ?? data.products ?? data.product_results ?? data.shopping_results ?? data.results ?? [];

export async function amazon(q: string): Promise<Offer[]> {
  const data = await get({ engine: "amazon", amazon_domain: "amazon.in", k: q });
  lastSample.amazon = trim(rows(data)[0]);
  return rows(data).map((r) => direct(r, "amazon", "Amazon")).filter((o): o is Offer => !!o);
}

export async function flipkart(q: string): Promise<Offer[]> {
  const data = await get({ engine: "flipkart", q });
  lastSample.flipkart = trim(rows(data)[0]);
  return rows(data).map((r) => direct(r, "flipkart", "Flipkart")).filter((o): o is Offer => !!o);
}
