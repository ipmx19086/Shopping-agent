// Serper.dev: Google Shopping and Google Lens results. 2,500 free searches.
import type { Offer } from "../types.ts";
import { storeOf } from "../stores.ts";
import { getJSON, num, parsePrice } from "./util.ts";

const post = (path: string, body: object) =>
  getJSON(`https://google.serper.dev/${path}`, {
    method: "POST",
    headers: { "X-API-KEY": process.env.SERPER_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ gl: "in", hl: "en", ...body }),
  });

export async function shopping(q: string): Promise<Offer[]> {
  const data = await post("shopping", { q, num: 40 });
  return (data.shopping ?? []).map((r: any): Offer => ({
    title: r.title,
    storeName: r.source ?? "",
    store: storeOf(r.source ?? r.link ?? ""),
    price: parsePrice(r.price),
    rating: num(r.rating),
    reviews: num(r.ratingCount),
    link: r.link,
    image: r.imageUrl ?? null,
  }));
}

export async function lens(url: string): Promise<Offer[]> {
  const data = await post("lens", { url });
  return (data.organic ?? []).map((r: any): Offer => ({
    title: r.title,
    storeName: r.source ?? "",
    store: storeOf(r.source ?? r.link ?? ""),
    price: parsePrice(r.price),
    rating: num(r.rating),
    reviews: num(r.ratingCount),
    link: r.link,
    image: r.imageUrl ?? r.thumbnailUrl ?? null,
  }));
}
