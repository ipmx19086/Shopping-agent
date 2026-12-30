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
  "Victoria's Secret", "Enamor", "Triumph", "Wacoal", "Amante", "Nykd",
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
  "mesh", "khadi", "leather", "faux leather", "suede", "canvas", "chambray", "twill", "terry", "tencel", "lyocell",
  "cotton linen", "pure cotton", "rayon blend", "acrylic", "pashmina",
];

// Words that start the description, never a brand. A title's leading words
// before the first of these are the brand ("Lovable Racerback Tank Top").
const NOT_BRAND = new Set(`women womens woman ladies lady girls girl men mens man gents boys boy kids kid unisex teen baby infant
red blue black white green yellow pink purple orange brown grey gray navy maroon beige cream olive teal multi multicolor off
solid printed striped checked self design ribbed slim regular relaxed oversized fitted fit sleeveless half full long short
round square v neck halter crop racerback casual formal basic classic premium pack set of new trendy stylish latest party
cotton linen polyester rayon viscose modal tencel lyocell silk denim knit jersey for with and the in a by
combo stylish sleeveless shirt shirts top tops tee baggy skinny bootcut flared wide leg high low mid waist rise
straight loose tapered cropped boyfriend mom vintage everyday stretchable winter summer sexy lace push up padded wired`.split(/\s+/));
const SIZE_TOKEN = /^(?:xx?s|s|m|l|xx?l|[2-5]xl|free size|\d{1,2}\s*-\s*\d{1,2}\s*(?:years?|yrs?|months?|m|y)|uk\s*\d{1,2}|\d{2})$/i;
const STORE_WORDS = /^(amazon|flipkart|myntra|ajio|meesho|nykaa|tata)$/i;

function leadingBrand(title: string): string | null {
  const words = title.replace(/[|,(].*$/, "").trim().split(/\s+/);
  const out: string[] = [];
  for (const w of words) {
    const bare = w.toLowerCase().replace(/['’]s$/, "").replace(/[^a-z0-9&'.-]/g, "");
    if (bare === "the" && out.length === 0) { out.push(w); continue; } // "The Cloth Crow", "The Souled Store"
    if (!bare || NOT_BRAND.has(bare) || ITEMS.includes(bare) || FABRICS.includes(bare) || /^\d/.test(bare)) break;
    out.push(w);
    if (out.length === 3) break;
  }
  if (out.length === 1 && /^the$/i.test(out[0])) return null;
  const b = out.join(" ");
  if (!b || STORE_WORDS.test(b) || !/^[A-Z0-9]/.test(b) || out.length === words.length) return null;
  return b;
}

const ITEMS = [
  "tank top", "tank", "crop top", "camisole", "t-shirt", "tshirt", "tee", "polo", "shirt", "blouse", "top", "kurta set",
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
  [/\bteens?\b/i, "Teens"],
  [/\bunisex\b/i, "Unisex"],
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const word = (w: string) => new RegExp(`(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])`, "i");
// Short brand names (AND, W, GAP, Max, Fig, H&M) are ordinary words too, so
// they only count when written exactly as the brand writes them.
const brandRe = (b: string) => (b.replace(/[^a-z0-9]/gi, "").length <= 4 ? new RegExp(`(^|[^A-Za-z0-9])${esc(b)}($|[^A-Za-z0-9])`) : word(b));
const titleCase = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

// Size only when the title states one: "Size M", "(L)", "XL", "4-5 Years", "UK 7".
const SIZE = /\b(?:size[:\s]*)?((?:xx?s|s|m|l|xx?l|[2-5]xl)(?:\s*[-/,]\s*(?:xx?s|s|m|l|xx?l|[2-5]xl))*|\d{1,2}\s*-\s*\d{1,2}\s*(?:years?|yrs?|months?)|uk\s*\d{1,2}|\d{2}\s*(?:waist|w))\b/i;

function sizeOf(title: string): string | null {
  // Single letters are only sizes when clearly marked: "Size M", "(M)", "(Red, L)".
  // "Size M" counts; "Plus Size Jeans" doesn't (what follows must be a size).
  const said = title.match(/\bsize[:\s]+([a-z0-9/-]{1,8})\b/i);
  if (said && (SIZE_TOKEN.test(said[1]) || /^(xx?s|s|m|l|xx?l|[2-5]xl)(\/(xx?s|s|m|l|xx?l|[2-5]xl))*$/i.test(said[1]))) return said[1].toUpperCase();
  for (const [, inner] of title.matchAll(/\(([^()]*)\)/g)) {
    const part = inner.split(",").map((x) => x.trim()).find((x) => SIZE_TOKEN.test(x) || /^(?:xx?s|s|m|l|xx?l|[2-5]xl)(?:\s*[-/]\s*(?:xx?s|s|m|l|xx?l|[2-5]xl))+$/i.test(x));
    if (part) return /years?|yrs?|months?|uk/i.test(part) ? part : part.toUpperCase();
  }
  const m = title.match(SIZE);
  if (!m) return null;
  const v = m[1];
  if (/^(s|m|l)$/i.test(v)) return null; // a lone S/M/L in a title is usually a word, not a size
  return /years?|yrs?|months?|waist|uk/i.test(v) ? v.replace(/\s+/g, " ") : v.toUpperCase();
}

export function fromTitle(title: string): Details {
  const brand = BRANDS.filter((b) => brandRe(b).test(title)).sort((a, b) => title.toLowerCase().indexOf(a.toLowerCase()) - title.toLowerCase().indexOf(b.toLowerCase()) || b.length - a.length)[0] ?? null;
  // All fabric words, in the title's order, longest phrase wins ("Ribbed Cotton Blend").
  const low = title.toLowerCase();
  const found = FABRICS.filter((f) => word(f).test(title));
  const fabrics = found
    .filter((f) => !found.some((g) => g !== f && g.includes(f)))
    .sort((a, b) => low.search(word(a)) - low.search(word(b)));
  const fabric = fabrics.length ? fabrics.join(" ") : null;
  const item = ITEMS.find((i) => new RegExp(`(^|[^a-z0-9])${esc(i)}e?s?($|[^a-z0-9])`, "i").test(title)) ?? null;
  const gender = GENDER.find(([r]) => r.test(title))?.[1] ?? null;
  return {
    brand: brand ? (title.match(brandRe(brand))?.[0].replace(/^[^a-z0-9]|[^a-z0-9.']$/gi, "") ?? brand) : leadingBrand(title),
    item: item ? titleCase(item) : null,
    fabric: fabric ? titleCase(fabric.replace(/\brib\b/, "ribbed")) : null,
    gender,
    size: sizeOf(title),
  };
}

// Accept a value from the AI only if the title really says it.
// True when every word is a style, colour or fit word ("Baggy", "High Waist").
export function isStyleWords(v: string): boolean {
  return v.trim().toLowerCase().split(/\s+/).every((w) => NOT_BRAND.has(w.replace(/['’]s$/, "")));
}

export function checked(title: string, ai: Partial<Details>, rules: Details): Details {
  const inTitle = (v: unknown) => typeof v === "string" && v.trim().length > 1 && word(v.trim()).test(title);
  const g = typeof ai.gender === "string" ? GENDER.find(([, label]) => label.toLowerCase() === ai.gender!.toLowerCase()) : undefined;
  return {
    brand: inTitle(ai.brand) && !isStyleWords(ai.brand!) ? (title.match(word(ai.brand!.trim()))![0].replace(/^[^a-z0-9]|[^a-z0-9.']$/gi, "")) : rules.brand,
    item: inTitle(ai.item) && ITEMS.some((i) => new RegExp(`(^|[^a-z0-9])${esc(i)}e?s?($|[^a-z0-9])`, "i").test(ai.item!)) ? titleCase(ai.item!.trim().toLowerCase()) : rules.item,
    fabric: inTitle(ai.fabric) ? titleCase(ai.fabric!.trim().toLowerCase()) : rules.fabric,
    gender: g && g[0].test(title) ? g[1] : rules.gender,
    size: inTitle(ai.size) ? ai.size!.trim().toUpperCase() : rules.size,
  };
}

// Same product in another size ("… Tank Top (S)" / "… Tank Top (XXL)"):
// the title with its size taken out, so the variants can be shown once.
export function withoutSize(title: string): string {
  return title
    .replace(/\(([^()]*)\)/g, (_, inner: string) => {
      const keep = inner.split(",").map((x) => x.trim()).filter((x) => !SIZE_TOKEN.test(x));
      return keep.length ? `(${keep.join(", ")})` : "";
    })
    .replace(/\bsize[:\s]*\S+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// Brand names compared loosely: "Victoria's Secret", "victoria secret" and
// "Victorias Secret" are the same; "&" and "and" too.
export function brandKey(v: string): string {
  return v.toLowerCase().replace(/['’`]/g, "").replace(/&/g, " and ")
    .split(/[^a-z0-9]+/).filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w)).join(" ");
}

const hasKey = (text: string, key: string) => ` ${brandKey(text)} `.includes(` ${key} `);

// The brand the shopper typed, if any. Candidates are known brands plus the
// brands of the listings that came back; a listing brand counts only if it
// isn't a style word and appears on 2+ listings or is a store's own name.
export function askedBrand(query: string, seen: { name: string; count: number; ownStore?: boolean }[]): string | null {
  // Stores' own spelling first ("KOTTY"), then the known list ("Kotty").
  const cands = [...seen.filter((c) => c.ownStore || c.count >= 2).sort((a, b) => b.count - a.count), ...BRANDS.map((name) => ({ name, count: 0 }))];
  let best: string | null = null;
  let bestLen = 0;
  for (const c of cands) {
    const key = brandKey(c.name);
    if (key.length < 3 || isStyleWords(c.name) || ITEMS.includes(key) || FABRICS.includes(key)) continue;
    if (hasKey(query, key) && key.length > bestLen) {
      best = c.name;
      bestLen = key.length;
    }
  }
  return best;
}

// Whether a listing is from the asked brand: its brand, its title or the
// store selling it names that brand.
export function isBrand(o: { title: string; storeName?: string; brand?: string | null }, brand: string): boolean {
  const key = brandKey(brand);
  return [o.brand ?? "", o.title, o.storeName ?? ""].some((t) => t && hasKey(t, key));
}

// Other ways stores name the same item ("Hooded Sweatshirt" for a hoodie).
const SAME_ITEM: Record<string, string[]> = {
  hoodie: ["hooded"], "t-shirt": ["tshirt", "tee", "t shirt"], tshirt: ["t-shirt", "tee"], tee: ["t-shirt", "tshirt"],
  "tank top": ["tank", "camisole"], tank: ["tank top"], coat: ["overcoat", "trench"], heels: ["heel", "pumps", "stilettos"],
  sneakers: ["sneaker", "running shoes", "casual shoes"], pants: ["trousers"], trousers: ["pants"], jeans: ["jean", "denims"],
  sweatshirt: ["hoodie", "hooded"], kurta: ["kurti"], kurti: ["kurta"], pyjama: ["pajama", "pyjamas", "night suit"],
};

// The kind of item the shopper asked for, as a test for listing titles:
// "women light blue denim long trench coat" → titles with coat/overcoat/trench.
export function itemTest(query: string): ((title: string) => boolean) | null {
  const item = ITEMS.find((i) => new RegExp(`(^|[^a-z0-9])${esc(i)}e?s?($|[^a-z0-9])`, "i").test(query));
  if (!item) return null;
  const words = [item, ...(SAME_ITEM[item] ?? [])];
  const re = new RegExp(`(^|[^a-z0-9])(${words.map(esc).join("|")})e?s?($|[^a-z0-9])`, "i");
  return (title) => re.test(title);
}
