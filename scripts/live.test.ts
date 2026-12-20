// Cases taken from real Amazon, Flipkart, Myntra and Ajio results.
import { test } from "node:test";
import assert from "node:assert/strict";
import { storeBrand } from "../lib/providers/serpapi.ts";
import { fromTitle } from "../lib/details.ts";

test("store brand field is cleaned", () => {
  assert.equal(storeBrand("Amazon Brand - INKAST"), "INKAST");
  assert.equal(storeBrand("KOTTY"), "KOTTY");
  assert.equal(storeBrand("Generic"), null);
  assert.equal(storeBrand(""), null);
  assert.equal(storeBrand(undefined), null);
});

test("ordinary words are not brands", () => {
  assert.equal(fromTitle("Sleeveless V- Neck Slim Fit Ribbed Knit Tank Crop Tops for Women & Girls and more").brand, null);
  assert.equal(fromTitle("Women's Crop Tank Top | Soft Breathable Cotton Blend").brand, null);
  assert.equal(fromTitle("Men's Premium Cotton Full Sleeve Shirt").brand, null);
  assert.equal(fromTitle("SSVT Premium Classic fit Pure Cotton Formal Shirt").brand, "SSVT");
  assert.equal(fromTitle("THE CLOTH CROW Women Slim Fit Square-Neck Tank Top For Women (Red, S)").brand, "THE CLOTH CROW");
});

test("'Plus Size Jeans' has no size; 'Size M' does", () => {
  assert.equal(fromTitle("Women's Denim Stretchable Mid Rise Plus Size Jeans").size, null);
  assert.equal(fromTitle("HRX Men Running T-Shirt Size M").size, "M");
});
