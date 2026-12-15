import { test } from "node:test";
import assert from "node:assert/strict";
import { fits, withAudience } from "../lib/audience.ts";

test("adds the audience to the search", () => {
  assert.equal(withAudience("red tank top", "women"), "women red tank top");
  assert.equal(withAudience("red tank top", "any"), "red tank top");
});

test("the picked audience replaces a typed one", () => {
  assert.equal(withAudience("men's red tank top", "women"), "women red tank top");
  assert.equal(withAudience("kids white shirt", "men"), "men white shirt");
});

test("drops listings meant for someone else", () => {
  assert.equal(fits("Roadster Men's Ribbed Tank Top", "women"), false);
  assert.equal(fits("Women Ribbed Tank Top", "women"), true);
  assert.equal(fits("Ribbed Cotton Tank Top", "women"), true); // no audience named: keep
  assert.equal(fits("Women Ribbed Tank Top", "men"), false);
  assert.equal(fits("Unisex Hoodie", "men"), true);
  assert.equal(fits("Girls Cotton Frock 4-5 Years", "kids"), true);
  assert.equal(fits("Men Slim Fit Shirt", "kids"), false);
});
