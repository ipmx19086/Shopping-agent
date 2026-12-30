export type Offer = {
  title: string;
  store: string;        // store id from lib/stores.ts, or "other"
  storeName: string;    // as shown by the source
  price: number;        // rupees
  rating: number | null;   // 0-5
  reviews: number | null;
  link: string;
  image: string | null;
  details?: import("./details.ts").Details;
  sizes?: string[];
  // "product": the store's own product page. "store-search": the store's
  // search for this exact title (when only a Google link was available).
  linkKind?: "product" | "store-search";
  urlBrand?: string | null; // brand at the start of the store's product URL
  storeBrand?: string | null; // brand exactly as the store lists it (Amazon, Flipkart)
  storeSize?: string | null;  // size the store lists for this result
  mrp?: number | null;        // the store's crossed-out price, when it shows one  // brand from the store's product URL, when the title leaves it out       // sizes of the same listing found as separate results
};

export type Scored = Offer & {
  score: number;         // 0-100 value score
  quality: number;       // 0-100
  priceScore: number;    // 0-100
  trustRating: number;   // rating after review-count adjustment
  why: string;
};

export type SearchResult = {
  query: string;
  provider: "serper" | "serpapi";
  best: Scored | null;
  results: Scored[];
  bestPerStore: Record<string, Scored>;
  lookalikes?: Offer[];
  photo?: { query: string; details: string[]; image?: string; source?: "image" | "instagram" | "youtube" | "page" };
  note?: string;
  brand?: string; // the brand named in the search; results are only that brand
  storesNamed?: string[]; // stores named in the search ("from myntra"); only these were searched
  stats?: { found: number; atChosenStores: number; forAudience: number; otherStores: Record<string, number>; details: string; sources?: Record<string, string>; rawSample?: Record<string, unknown> };   // listings left out so one brand can't fill the list
  searchesUsed: number;
};
