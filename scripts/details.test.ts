import { test } from "node:test";
import assert from "node:assert/strict";
import { checked, fromTitle, withoutSize } from "../lib/details.ts";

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

test("brand from the title's leading words when it's not a known brand", () => {
  assert.equal(fromTitle("Lovable Racerback Tank Top for Women").brand, "Lovable");
  assert.equal(fromTitle("SZN Red Ribbed Halter Neck Crop Tank Top(S) by Myntra").brand, "SZN");
  assert.equal(fromTitle("Tencel Ribbed Modal Tank").brand, null); // a fabric, not a brand
});

test("size inside colour brackets, plurals and teens", () => {
  assert.equal(fromTitle("Glowberry Women Ribbed Tank Top For Women (Red, L)").size, "L");
  assert.equal(fromTitle("The Souled Store Men Cotton Linen Shirts").item, "Shirt");
  assert.equal(fromTitle("Mango Teen square neck tank top").gender, "Teens");
});

test("size variants share one key", () => {
  assert.equal(withoutSize("SZN Red Tank Top(S) by Myntra"), withoutSize("SZN Red Tank Top(XXL) by Myntra"));
  assert.notEqual(withoutSize("LEIA Tank Top (Red, L)"), withoutSize("LEIA Tank Top (Black, L)"));
});

test("style words are not brands, and an item must be a real item", () => {
  const t = "Baggy Jeans for Women | Woman High Waist Wide Leg Trendy Pants";
  const d = checked(t, { brand: "Baggy", item: "Jeans" }, fromTitle(t));
  assert.equal(d.brand, null);
  assert.equal(d.item, "Jeans");
  assert.equal(checked("Tokyo Talkies Women Slim", { item: "Slim" }, fromTitle("Tokyo Talkies Women Slim")).item, null);
});

test("results keep to the kind of item asked for", async () => {
  const { itemTest } = await import("../lib/details.ts");
  const coat = itemTest("women light blue denim long trench coat")!;
  assert.ok(coat("Women's Polo Neck Full Sleeves Patch Pocket Denim Overcoat Knee-Length"));
  assert.ok(coat("LifeShe Denim Trench Coat Women Midi Long Jean Jacket"));
  assert.ok(!coat("Women's Cotton Turtle Neck Sweater"));
  const hoodie = itemTest("hoodie")!;
  assert.ok(hoodie("Unisex-Adult Hooded Sweatshirt"));
  assert.ok(hoodie("Nobero Oversized Solid Hoodie for Men"));
  assert.ok(!hoodie("Men's Printed Round Neck T-Shirt"));
  assert.equal(itemTest("victoria secret"), null);
});
