// Cases taken from real Amazon, Flipkart, Myntra and Ajio results.
import { test } from "node:test";
import assert from "node:assert/strict";
import { storeBrand, urlBrand } from "../lib/providers/serpapi.ts";
import { fromTitle } from "../lib/details.ts";

test("brand from the store's product URL when the title leaves it out", () => {
  assert.equal(urlBrand("https://www.amazon.in/VESTRO-VOGUE-Crop-Red-Breathable/dp/B0X", "Women's Crop Tank Top | Soft Breathable Cotton Blend"), "VESTRO VOGUE");
  assert.equal(urlBrand("https://www.amazon.in/Thomas-Scott-Casual-Cutaway-Collar/dp/B0X", "Men's | Solid | Half Sleeve | Slim Fit | Casual Shirt"), "Thomas Scott");
  assert.equal(urlBrand("https://www.flipkart.com/prime-love-casual-solid-women-red-top/p/itm76", "Casual Sleeveless Solid Women Red Top"), "Prime Love");
});

test("style words in the URL are not brands", () => {
  assert.equal(urlBrand("https://www.amazon.in/Baggy-Women-Waist-Trendy/dp/B0X", "Jeans for Women | Wide Leg"), null);
  assert.equal(urlBrand("https://www.amazon.in/Rajeev-Enterprise-Everyday-Straight/dp/B0X", "Cotton Straight Fit Jeans for Women"), "Rajeev Enterprise");
});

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

test("Google's seller suffix is dropped from titles", async () => {
  const { storeTitle } = await import("../lib/providers/serpapi.ts");
  assert.equal(storeTitle("H&M Oversized Fit Printed Hoodie (XS) by Myntra", "Myntra"), "H&M Oversized Fit Printed Hoodie (XS)");
  assert.equal(storeTitle("Victoria's Secret Very Sexy Push-Up Bra At Nykaa", "Nykaa Fashion"), "Victoria's Secret Very Sexy Push-Up Bra");
  assert.equal(storeTitle("Very Sexy Viper Lace Push-Up Bra, Black, 34B - Women's Bras - Victoria's Secret", "Victoria's Secret"), "Very Sexy Viper Lace Push-Up Bra, Black, 34B - Women's Bras");
  assert.equal(storeTitle("BAESD Women Printed Hooded Sweatshirtby Myntra", "Myntra"), "BAESD Women Printed Hooded Sweatshirt");
  assert.equal(storeTitle("Kasendra Women Sweatshirt'\"'by Myntra", "Myntra"), "Kasendra Women Sweatshirt");
  assert.equal(storeTitle("Women Sweatshirt at Nykaa Fashion", "Nykaa Fashion"), "Women Sweatshirt");
  assert.equal(storeTitle("Nobero Oversized Solid Hoodie for Men Cotton Fleece", "Myntra"), "Nobero Oversized Solid Hoodie for Men Cotton Fleece");
});
