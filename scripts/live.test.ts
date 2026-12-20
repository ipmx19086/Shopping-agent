// Cases taken from real Amazon, Flipkart, Myntra and Ajio results.
import { test } from "node:test";
import assert from "node:assert/strict";
import { urlBrand } from "../lib/providers/serpapi.ts";
import { fromTitle } from "../lib/details.ts";

test("brand from the store's product URL when the title leaves it out", () => {
  assert.equal(urlBrand("https://www.amazon.in/VESTRO-VOGUE-Crop-Red-Breathable/dp/B0X", "Women's Crop Tank Top | Soft Breathable Cotton Blend"), "VESTRO VOGUE");
  assert.equal(urlBrand("https://www.amazon.in/Enamor-E025-BLK-Womens-Top-E025-B/dp/B0X", "E025 Essentials Stay New Slim Fit Soft"), "Enamor");
  assert.equal(urlBrand("https://www.amazon.in/Thomas-Scott-Casual-Cutaway-Collar/dp/B0X", "Men's | Solid | Half Sleeve | Slim Fit | Casual Shirt"), "Thomas Scott");
  assert.equal(urlBrand("https://www.flipkart.com/prime-love-casual-solid-women-red-top/p/itm76", "Casual Sleeveless Solid Women Red Top"), "Prime Love");
  assert.equal(urlBrand("https://www.flipkart.com/javier-men-solid-casual-grey-shirt/p/itmf2", "Men Relaxed Fit Solid Spread Collar Casual Shirt"), "Javier");
});

test("no URL brand when the URL starts with title words", () => {
  assert.equal(urlBrand("https://www.amazon.in/Womens-Super-Combed-Cotton-Fabric/dp/B0X", "A I Star PK-1 Women's Super Combed Cotton Rib Fabric"), null);
  assert.equal(urlBrand("https://www.amazon.in/Premium-Classic-Versatile-Stylish/dp/B0X", "SSVT Premium Classic fit Pure Cotton Formal Shirt"), null);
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
