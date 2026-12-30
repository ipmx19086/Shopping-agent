export type Store = { id: string; name: string; match: RegExp; default: boolean };

export const STORES: Store[] = [
  { id: "amazon", name: "Amazon", match: /amazon/i, default: true },
  { id: "flipkart", name: "Flipkart", match: /flipkart/i, default: true },
  { id: "myntra", name: "Myntra", match: /myntra/i, default: true },
  { id: "ajio", name: "Ajio", match: /ajio/i, default: true },
  { id: "meesho", name: "Meesho", match: /meesho/i, default: false },
  { id: "nykaa", name: "Nykaa Fashion", match: /nykaa/i, default: false },
  { id: "tatacliq", name: "Tata CLiQ", match: /tata\s*cliq|tatacliq/i, default: false },
];

// The store's own search page, for listings that only came with a Google link.
const SEARCH: Record<string, (t: string) => string> = {
  myntra: (t) => `https://www.myntra.com/${encodeURIComponent(t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))}?rawQuery=${encodeURIComponent(t)}`,
  ajio: (t) => `https://www.ajio.com/search/?text=${encodeURIComponent(t)}`,
  amazon: (t) => `https://www.amazon.in/s?k=${encodeURIComponent(t)}`,
  flipkart: (t) => `https://www.flipkart.com/search?q=${encodeURIComponent(t)}`,
  meesho: (t) => `https://www.meesho.com/search?q=${encodeURIComponent(t)}`,
  nykaa: (t) => `https://www.nykaafashion.com/catalogsearch/result/?q=${encodeURIComponent(t)}`,
  tatacliq: (t) => `https://www.tatacliq.com/search/?searchCategory=all&text=${encodeURIComponent(t)}`,
};

export const storeSearch = (store: string, title: string) => SEARCH[store]?.(title) ?? null;

export function storeOf(source: string): string {
  return STORES.find((s) => s.match.test(source))?.id ?? "other";
}

export const storeName = (id: string) => STORES.find((s) => s.id === id)?.name ?? id;

// Stores named in the search ("hoodie from myntra", "jeans on amazon"): the
// search keeps to them, and their names leave the search words.
export function storesInQuery(q: string): { ids: string[]; rest: string } {
  const ids: string[] = [];
  let rest = q;
  for (const s of STORES) {
    const name = s.match.source.replace(/\\s\*/g, "\\s*");
    const re = new RegExp(`\\b(?:(?:from|on|at|in|via)\\s+)?(?:${name})(?:\\.com|\\.in)?(?:\\s+fashion)?\\b`, "gi");
    if (re.test(rest)) {
      ids.push(s.id);
      rest = rest.replace(re, " ");
    }
  }
  rest = rest.replace(/\s+(?:and|or|,)\s*$/i, "").replace(/^\s*(?:and|or|,)\s+/i, "").replace(/\s{2,}/g, " ").trim();
  return { ids, rest: rest || q };
}
