import type { Offer, Scored } from "./types.ts";

// Value ("ROI") score: how much trusted quality you get per rupee.
//
// 1. Trusted rating: a Bayesian average pulls ratings with few reviews toward
//    a typical 3.9, so 4.8 from 6 reviews ranks below 4.3 from 12,000.
// 2. Quality 0-100: trusted rating mapped from 3.0 (0) to 5.0 (100).
// 3. Price 0-100 against the median price of the results: the median scores
//    50, half the median 100, double the median 0 (log scale, so ₹300 vs ₹600
//    counts as much as ₹1,000 vs ₹2,000).
// 4. Popularity 0-100 from the number of reviews (log scale: 10 → 25,
//    100 → 50, 10,000 → 100), so proven products beat barely-reviewed ones.
// 5. Score = 45% quality + 35% price + 20% popularity. No rating → quality 0.
// Listings with at least MIN_PROVEN reviews come first, so the best pick is
// never something only a handful of people have reviewed.
export const PRIOR_RATING = 3.9;
export const PRIOR_WEIGHT = 50;
export const MIN_PROVEN = 20;
const W = { quality: 0.45, price: 0.35, popularity: 0.2 };

const clamp = (x: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));

export function trustedRating(rating: number | null, reviews: number | null): number {
  if (rating == null || !reviews) return 0;
  return (reviews * rating + PRIOR_WEIGHT * PRIOR_RATING) / (reviews + PRIOR_WEIGHT);
}

export function rank(offers: Offer[], opts: { maxPrice?: number; minRating?: number } = {}): Scored[] {
  const list = offers.filter(
    (o) =>
      o.price > 0 &&
      (!opts.maxPrice || o.price <= opts.maxPrice) &&
      (!opts.minRating || (o.rating ?? 0) >= opts.minRating),
  );
  if (!list.length) return [];
  const sorted = list.map((o) => o.price).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const scored = list.map((o): Scored => {
    const trust = trustedRating(o.rating, o.reviews);
    const quality = trust ? clamp(((trust - 3) / 2) * 100) : 0;
    const priceScore = clamp(50 + (50 * Math.log(median / o.price)) / Math.LN2);
    const popularity = clamp((Math.log10((o.reviews ?? 0) + 1) / 4) * 100);
    const score = Math.round(W.quality * quality + W.price * priceScore + W.popularity * popularity);
    return { ...o, score, quality: Math.round(quality), priceScore: Math.round(priceScore), trustRating: +trust.toFixed(2), why: "" };
  });
  const proven = (s: Scored) => ((s.reviews ?? 0) >= MIN_PROVEN ? 1 : 0);
  scored.sort((a, b) => proven(b) - proven(a) || b.score - a.score || (b.reviews ?? 0) - (a.reviews ?? 0) || a.price - b.price);
  for (const s of scored) s.why = explain(s, scored);
  return scored;
}

function explain(s: Scored, all: Scored[]): string {
  const prices = all.map((x) => x.price).sort((a, b) => a - b);
  const median = prices[Math.floor(prices.length / 2)];
  const parts: string[] = [];
  if (s.rating != null && s.reviews) parts.push(`${s.rating.toFixed(1)}★ from ${s.reviews.toLocaleString("en-IN")} reviews`);
  else parts.push("no ratings yet");
  const diff = Math.round(((median - s.price) / median) * 100);
  if (diff >= 5) parts.push(`${diff}% below the typical price`);
  else if (diff <= -5) parts.push(`${-diff}% above the typical price`);
  else parts.push("around the typical price");
  if (s.reviews != null && s.reviews < 20) parts.push("few reviews, so rating is discounted");
  return parts.join(" · ");
}

export function bestPerStore(scored: Scored[]): Record<string, Scored> {
  const out: Record<string, Scored> = {};
  for (const s of scored) if (!out[s.store]) out[s.store] = s;
  return out;
}
