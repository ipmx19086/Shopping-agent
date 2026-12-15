// Demo mode: made-up listings so the app works before any key is set.
// Every result says it is sample data; nothing here is a real price.
import type { Offer } from "../types.ts";
import { STORES } from "../stores.ts";

function seeded(str: string) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) % 10000) / 10000;
}

const FABRICS = ["Cotton", "Ribbed Cotton", "Cotton Blend", "Polyester", "Viscose Rayon", "Linen Blend"];
// Sample brands that fit who the item is for, so a men's search never shows a women's label.
const BRANDS: Record<string, string[]> = {
  women: ["DressBerry", "Tokyo Talkies", "Urbanic", "Vero Moda", "ONLY", "Roadster", "Mast & Harbour", "Here&Now"],
  men: ["Roadster", "HRX", "Van Heusen", "Allen Solly", "Wrogn", "Peter England", "Highlander", "Louis Philippe"],
  kids: ["Gini & Jony", "Hopscotch", "Max", "UCB", "Mothercare", "H&M", "Allen Solly", "Pepe Jeans"],
};

export function shopping(q: string): Offer[] {
  const r = seeded(q.toLowerCase());
  const who = /\b(women|ladies|girls?)\b/i.test(q) ? "women" : /\b(kids?|boys?|baby)\b/i.test(q) ? "kids" : /\bmen\b/i.test(q) ? "men" : "";
  const gender = { women: "Women", men: "Men", kids: "Kids", "": "" }[who];
  const label = q.replace(/\b(women|ladies|girls?|men|kids?|boys?|baby)\b/gi, "").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());
  const brands = who ? BRANDS[who] : [...BRANDS.women.slice(0, 4), ...BRANDS.men.slice(0, 4)];
  const base = 300 + Math.floor(r() * 900);
  return STORES.flatMap((s) =>
    Array.from({ length: s.default ? 4 : 2 }, (_, i): Offer => {
      const reviews = r() < 0.15 ? Math.floor(r() * 15) : Math.floor(50 + r() ** 2 * 20000);
      return {
        title: [brands[Math.floor(r() * brands.length)], gender, FABRICS[Math.floor(r() * FABRICS.length)], label].filter(Boolean).join(" "),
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
