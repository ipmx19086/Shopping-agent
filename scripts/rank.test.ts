import { test } from "node:test";
import assert from "node:assert/strict";
import { rank, trustedRating } from "../lib/rank.ts";
import type { Offer } from "../lib/types.ts";

const o = (p: Partial<Offer>): Offer => ({ title: "x", store: "amazon", storeName: "Amazon", price: 500, rating: 4, reviews: 100, link: "#", image: null, ...p });

test("few reviews are pulled toward the prior", () => {
  assert.ok(trustedRating(4.8, 6) < trustedRating(4.3, 12000));
});

test("well-reviewed cheaper item beats pricey one", () => {
  const r = rank([o({ title: "a", price: 1200, rating: 4.4, reviews: 3000 }), o({ title: "b", price: 450, rating: 4.3, reviews: 8000 })]);
  assert.equal(r[0].title, "b");
});

test("filters by max price and min rating", () => {
  const r = rank([o({ price: 2000 }), o({ price: 300, rating: 3.2 }), o({ price: 400 })], { maxPrice: 1000, minRating: 3.5 });
  assert.equal(r.length, 1);
  assert.equal(r[0].price, 400);
});

test("unrated items rank below rated ones at similar price", () => {
  const r = rank([o({ title: "u", price: 480, rating: null, reviews: null }), o({ title: "r", price: 500 })]);
  assert.equal(r[0].title, "r");
});

test("a 5-star item with one review is not the best pick", () => {
  const r = rank([o({ title: "one", price: 299, rating: 5, reviews: 1 }), o({ title: "many", price: 397, rating: 4, reviews: 1200 }), o({ title: "mid", price: 600, rating: 4, reviews: 300 })]);
  assert.equal(r[0].title, "many");
});
