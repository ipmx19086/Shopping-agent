import { test } from "node:test";
import assert from "node:assert/strict";
import { checked, fromTitle } from "../lib/details.ts";

test("reads brand, item, fabric and gender from a real-style title", () => {
  const d = fromTitle("Tokyo Talkies Women Red Solid Ribbed Cotton Tank Top");
  assert.deepEqual(d, { brand: "Tokyo Talkies", item: "Tank Top", fabric: "Ribbed Cotton", gender: "Women", size: null });
});

test("brand keeps the store's spelling and the earliest brand wins", () => {
  assert.equal(fromTitle("Levi's Men Slim Fit Jeans").brand, "Levi's");
  assert.equal(fromTitle("ONLY Women Polyester Crop Top").brand, "ONLY");
});

test("size only when the title states it", () => {
  assert.equal(fromTitle("Gini & Jony Girls Cotton Frock 4-5 Years").size, "4-5 Years");
  assert.equal(fromTitle("HRX Men Running T-Shirt Size M").size, "M");
  assert.equal(fromTitle("Roadster Men Cotton Shirt").size, null);
  assert.equal(fromTitle("Max Women Top (XL)").size, "XL");
});

test("unknown brand or fabric stays empty instead of guessed", () => {
  const d = fromTitle("Women Red Sleeveless Top");
  assert.equal(d.brand, null);
  assert.equal(d.fabric, null);
});

test("AI answers are dropped unless the title says them", () => {
  const title = "Kotty Women Cotton Tank Top";
  const d = checked(title, { brand: "Zara", fabric: "cotton", gender: "Men", item: "tank top" }, fromTitle(title));
  assert.equal(d.brand, "Kotty");     // Zara isn't in the title
  assert.equal(d.fabric, "Cotton");
  assert.equal(d.gender, "Women");    // Men isn't in the title
});

test("AI can find a brand the list doesn't know, if it's in the title", () => {
  const title = "Glitchez Women Ribbed Tank Top";
  assert.equal(checked(title, { brand: "Glitchez" }, fromTitle(title)).brand, "Glitchez");
});
