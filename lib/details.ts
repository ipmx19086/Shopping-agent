// One uniform description per listing: brand, item, fabric, gender, size.
//
// Rule: nothing is invented. Every value must be words that appear in the
// store's own title. If the title doesn't say it, the field stays empty and
// the page shows "not listed". Gemini (when a key is set) only helps pick
// the words out; its answers are checked against the title the same way.

export type Details = {
  brand: string | null;
  item: string | null;
  fabric: string | null;
  gender: string | null;
  size: string | null;
};

const BRANDS = [
  "Allen Solly", "American Eagle", "AND", "Aeropostale", "Biba", "Bewakoof", "Campus Sutra", "DressBerry",
  "FabAlley", "Fig", "Forever 21", "GAP", "H&M", "Here&Now", "HRX", "Indya", "Jack & Jones", "Jockey",
  "Levi's", "Libas", "Louis Philippe", "Marks & Spencer", "Max", "Mango", "Mast & Harbour", "Nike",
  "ONLY", "Peter England", "Pepe Jeans", "Puma", "Adidas", "Reebok", "Roadster", "Rare Rabbit", "Snitch",
  "Souled Store", "The Souled Store", "Tokyo Talkies", "Tommy Hilfiger", "U.S. Polo Assn.", "US Polo",
  "Urbanic", "Van Heusen", "Vero Moda", "W", "Wrogn", "Zara", "Zivame", "Clovia", "Highlander", "Harpa",
  "Amazon Brand - Symbol", "Symbol", "Amazon Brand - Myx", "Myx", "Dennis Lingo", "Lymio", "Leriya Fashion",
  "Trendyol", "SASSAFRAS", "Berrylush", "StyleStone", "Kotty", "Fashion Fricks", "Miss Chase", "Ketch",
  "Fort Collins", "Lux Cozi", "Dollar", "Rupa", "Chkokko", "Decathlon", "Kalenji", "Domyos", "Gini & Jony",
  "Hopscotch", "Mothercare", "UCB", "United Colors of Benetton", "Benetton", "Superdry", "Calvin Klein",
];

const FABRICS = [
  "organic cotton", "cotton blend", "cotton", "linen blend", "linen", "polyester", "poly cotton", "viscose rayon",
  "viscose", "rayon", "modal", "lycra", "spandex", "elastane", "nylon", "silk", "satin", "chiffon", "georgette",
  "crepe", "denim", "wool", "woollen", "fleece", "velvet", "corduroy", "jersey", "knit", "ribbed", "rib", "lace",
  "mesh", "khadi", "leather", "faux leather", "suede", "canvas", "chambray", "twill", "terry",
];

const ITEMS = [
  "tank top", "crop top", "camisole", "t-shirt", "tshirt", "tee", "polo", "shirt", "blouse", "top", "kurta set",
  "kurti", "kurta", "saree", "lehenga", "dress", "gown", "jumpsuit", "co-ord set", "co-ord", "jeans", "jeggings",
  "trousers", "pants", "chinos", "joggers", "track pants", "shorts", "skirt", "palazzo", "leggings", "hoodie",
  "sweatshirt", "sweater", "cardigan", "jacket", "blazer", "coat", "shrug", "vest", "bra", "briefs", "boxers",
  "nightsuit", "pyjama", "sneakers", "shoes", "heels", "sandals", "flats", "slippers", "boots", "loafers",
  "handbag", "backpack", "wallet", "watch", "sunglasses", "cap",
];

const GENDER: [RegExp, string][] = [
  [/\b(women'?s?|woman|ladies|lady|female)\b/i, "Women"],
  [/\bgirls?'?\b/i, "Girls"],
  [/\bboys?'?\b/i, "Boys"],
  [/\b(kids?|children|child|infant|baby|toddler)\b/i, "Kids"],
  [/\b(men'?s?|man|gents|male)\b/i, "Men"],
  [/\bunisex\b/i, "Unisex"],
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (w: string) => new RegExp(`(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])`, "i");
const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

// Size only when the title states one: "Size M", "(L)", "XL", "4-5 Years", "UK 7".
const SIZE = /\b(?:size[:\s]*)?((?:xx?s|s|m|l|xx?l|[2-5]xl)(?:\s*[-/,]\s*(?:xx?s|s|m|l|xx?l|[2-5]xl))*|\d{1,2}\s*-\s*\d{1,2}\s*(?:years?|yrs?|months?)|uk\s*\d{1,2}|\d{2}\s*(?:waist|w))\b/i;

function sizeOf(title: string): string | null {
  // Single letters are only sizes when clearly marked, e.g. "Size M" or "(M)".
  const marked = title.match(/\bsize[:\s]*([a-z0-9/ -]{1,12}?)(?=[,)|]|$|\s{2})/i) ?? title.match(/\(((?:xx?s|s|m|l|xx?l|[2-5]xl)(?:\s*[-/,]\s*(?:xx?s|s|m|l|xx?l|[2-5]xl))*)\)/i);
  if (marked) return marked[1].trim().toUpperCase();
  const m = title.match(SIZE);
  if (!m) return null;
  const v = m[1];
  if (/^(s|m|l)$/i.test(v)) return null; // a lone S/M/L in a title is usually a word, not a size
  return /years?|yrs?|months?|waist|uk/i.test(v) ? v.replace(/\s+/g, " ") : v.toUpperCase();
}

export function fromTitle(title: string): Details {
  const brand = BRANDS.filter((b) => word(b).test(title)).sort((a, b) => title.toLowerCase().indexOf(a.toLowerCase()) - title.toLowerCase().indexOf(b.toLowerCase()) || b.length - a.length)[0] ?? null;
  // All fabric words, in the title's order, longest phrase wins ("Ribbed Cotton Blend").
  const low = title.toLowerCase();
  const found = FABRICS.filter((f) => word(f).test(title));
  const fabrics = found
    .filter((f) => !found.some((g) => g !== f && g.includes(f)))
    .sort((a, b) => low.search(word(a)) - low.search(word(b)));
  const fabric = fabrics.length ? fabrics.join(" ") : null;
  const item = ITEMS.find((i) => word(i).test(title)) ?? null;
  const gender = GENDER.find(([r]) => r.test(title))?.[1] ?? null;
  return {
    brand: brand ? (title.match(word(brand))?.[0].replace(/^[^a-z0-9]|[^a-z0-9.']$/gi, "") ?? brand) : null,
    item: item ? titleCase(item) : null,
    fabric: fabric ? titleCase(fabric.replace(/\brib\b/, "ribbed")) : null,
    gender,
    size: sizeOf(title),
  };
}

// Accept a value from the AI only if the title really says it.
export function checked(title: string, ai: Partial<Details>, rules: Details): Details {
  const inTitle = (v: unknown) => typeof v === "string" && v.trim().length > 1 && word(v.trim()).test(title);
  const g = typeof ai.gender === "string" ? GENDER.find(([, label]) => label.toLowerCase() === ai.gender!.toLowerCase()) : undefined;
  return {
    brand: inTitle(ai.brand) ? (title.match(word(ai.brand!.trim()))![0].replace(/^[^a-z0-9]|[^a-z0-9.']$/gi, "")) : rules.brand,
    item: inTitle(ai.item) ? titleCase(ai.item!.trim().toLowerCase()) : rules.item,
    fabric: inTitle(ai.fabric) ? titleCase(ai.fabric!.trim().toLowerCase()) : rules.fabric,
    gender: g && g[0].test(title) ? g[1] : rules.gender,
    size: inTitle(ai.size) ? ai.size!.trim().toUpperCase() : rules.size,
  };
}
