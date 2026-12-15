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

export function storeOf(source: string): string {
  return STORES.find((s) => s.match.test(source))?.id ?? "other";
}

export const storeName = (id: string) => STORES.find((s) => s.id === id)?.name ?? id;
