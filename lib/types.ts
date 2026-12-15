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
  provider: "serper" | "serpapi" | "demo";
  best: Scored | null;
  results: Scored[];
  bestPerStore: Record<string, Scored>;
  lookalikes?: Offer[];
  photo?: { query: string; details: string[] };
  note?: string;
  hiddenByBrand?: number;   // listings left out so one brand can't fill the list
  searchesUsed: number;
};
