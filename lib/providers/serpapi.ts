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
