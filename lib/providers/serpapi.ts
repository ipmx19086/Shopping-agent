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
    rating: num(pick(r, "rating", "ratings.rating", "rating.value")),
    reviews: num(pick(r, "reviews", "ratings_count", "ratings_total", "rating_count", "ratings.count", "reviews_count")),
    link: String(link),
    image: pick(r, "thumbnail", "image", "thumbnails.0") ?? null,
    linkKind: "product",
  };
}

const rows = (data: any): any[] => data.organic_results ?? data.products ?? data.product_results ?? data.shopping_results ?? data.results ?? [];

export async function amazon(q: string): Promise<Offer[]> {
  const data = await get({ engine: "amazon", amazon_domain: "amazon.in", k: q });
  return rows(data).map((r) => direct(r, "amazon", "Amazon")).filter((o): o is Offer => !!o);
}

export async function flipkart(q: string): Promise<Offer[]> {
  const data = await get({ engine: "flipkart", q });
  return rows(data).map((r) => direct(r, "flipkart", "Flipkart")).filter((o): o is Offer => !!o);
}
