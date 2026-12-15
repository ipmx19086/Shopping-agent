// Demo mode: made-up listings so the app works before any key is set.
// Every result says it is sample data; nothing here is a real price.
import type { Offer } from "../types.ts";
import { STORES } from "../stores.ts";

function seeded(str: string) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 10000) / 10000;
}

const STYLES = ["Ribbed", "Cotton", "Slim fit", "Relaxed", "Basic", "Premium", "Stretch", "Everyday"];
const BRANDS = ["Urbanic", "Roadster", "HRX", "DressBerry", "Max", "Van Heusen", "Tokyo Talkies", "Levi's"];

export function shopping(q: string): Offer[] {
  const r = seeded(q.toLowerCase());
  const label = q.replace(/\b\w/g, (c) => c.toUpperCase());
  const base = 300 + Math.floor(r() * 900);
  return STORES.flatMap((s) =>
    Array.from({ length: s.default ? 4 : 2 }, (_, i): Offer => {
      const reviews = r() < 0.15 ? Math.floor(r() * 15) : Math.floor(50 + r() ** 2 * 20000);
      return {
        title: `${BRANDS[Math.floor(r() * BRANDS.length)]} ${STYLES[(i + Math.floor(r() * 8)) % 8]} ${label}`,
        store: s.id,
        storeName: s.name,
        price: Math.round((base * (0.55 + r() * 1.1)) / 10) * 10 - 1,
        rating: +(3.4 + r() * 1.5).toFixed(1),
        reviews,
        link: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(q + " " + s.name)}&sample=${i}`,
        image: null,
      };
    }),
  );
}
