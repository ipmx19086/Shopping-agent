// Who the item is for. Steers the search words and drops listings that are
// plainly meant for someone else (a "men's" tee in a women's search).
export type Audience = "any" | "women" | "men" | "kids";
export const AUDIENCES: { id: Audience; label: string }[] = [
  { id: "any", label: "Any" },
  { id: "women", label: "Women" },
  { id: "men", label: "Men" },
  { id: "kids", label: "Kids" },
];

export const asAudience = (v: unknown): Audience =>
  AUDIENCES.some((a) => a.id === v) ? (v as Audience) : "any";

const WORDS = /\b(women'?s?|woman|ladies|lady|girls?|men'?s?|man|gents|boys?|kids?|child(ren)?|baby|unisex|female|male)\b/gi;

// "red tank top" + women -> "women red tank top". The shopper's pick wins
// over any audience word they typed.
export function withAudience(query: string, a: Audience): string {
  if (a === "any") return query;
  const rest = query.replace(WORDS, " ").replace(/\s+/g, " ").trim();
  return `${a} ${rest}`;
}

const RULES: Record<Exclude<Audience, "any">, { no: RegExp; yes: RegExp }> = {
  women: { no: /\b(men'?s?|man|gents|boys?|kids?|baby|infant|toddler)\b/i, yes: /\b(women'?s?|woman|ladies|unisex)\b/i },
  men: { no: /\b(women'?s?|woman|ladies|girls?|kids?|boys?|baby|infant|toddler)\b/i, yes: /\b(men'?s?|man|gents|unisex)\b/i },
  kids: { no: /\b(women'?s?|woman|ladies|men'?s?|man|gents)\b/i, yes: /\b(kids?|boys?|girls?|baby|infant|toddler|child(ren)?|unisex|\d+\s*-\s*\d+\s*y(ea)?rs?)\b/i },
};

// Keep a listing unless its title names only some other audience.
export function fits(title: string, a: Audience): boolean {
  if (a === "any") return true;
  const r = RULES[a];
  return r.yes.test(title) || !r.no.test(title);
}
