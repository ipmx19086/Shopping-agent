// A brand named in the search narrows results to that brand.
import { test } from "node:test";
import assert from "node:assert/strict";
import { askedBrand, brandKey, isBrand } from "../lib/details.ts";

test("brand names compare loosely", () => {
  assert.equal(brandKey("Victoria's Secret"), brandKey("victoria secret"));
  assert.equal(brandKey("Victorias Secret"), brandKey("Victoria’s Secret"));
  assert.equal(brandKey("Marks & Spencer"), brandKey("marks and spencer"));
});

test("finds the brand in the search", () => {
  assert.equal(askedBrand("victoria secret bra", []), "Victoria's Secret");
  assert.equal(askedBrand("women victorias secret push up bra", []), "Victoria's Secret");
  assert.equal(askedBrand("levis 511 jeans", []), "Levi's");
  assert.equal(askedBrand("red tank top", []), null);
  assert.equal(askedBrand("black denim jacket", [{ name: "Winter", count: 1 }]), null);
});

test("a brand seen in results counts only when it is real enough", () => {
  assert.equal(askedBrand("kotty jeans", [{ name: "KOTTY", count: 3 }]), "KOTTY");
  assert.equal(askedBrand("winter jacket", [{ name: "Winter", count: 3 }]), null); // a season, not a brand
  assert.equal(askedBrand("pretty secret bra", [{ name: "PrettySecret", count: 1 }]), null);
});

test("which listings are from the brand", () => {
  const vs = "Victoria's Secret";
  assert.ok(isBrand({ title: "Very Sexy Viper Lace Push-Up Bra, Black, 34B - Women's Bras - Victoria's Secret", brand: "Very Sexy Viper" }, vs));
  assert.ok(isBrand({ title: "Twinkle Silver Lace Push-up Bra", storeName: "Victoria's Secret" }, vs));
  assert.ok(isBrand({ title: "Bombshell Add-2-Cups Push-up Bra", brand: "Victoria's Secret" }, vs));
  assert.ok(!isBrand({ title: "Women Everyday Heavily Padded Bra", brand: "Secret Charm", storeName: "Flipkart" }, vs));
  assert.ok(!isBrand({ title: "Women Full Coverage Non Padded Bra", brand: "victoria enterprise", storeName: "Flipkart" }, vs));
  assert.ok(!isBrand({ title: "Love Secret GS Panties", brand: "Love Secret GS", storeName: "Amazon" }, vs));
});
