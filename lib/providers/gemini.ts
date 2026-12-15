// Google Gemini (free tier) reads a clothing photo and writes a shopping query.
import { getJSON } from "./util.ts";
import type { Audience } from "../audience.ts";

export type PhotoRead = { query: string; details: string[] };

const PROMPT = `You are a fashion buyer. Look at the main clothing item or accessory in this photo.
Reply with JSON only, no markdown:
{"query": "<a 4-9 word search an Indian shopper would type to find this exact item, e.g. 'women red ribbed cotton tank top'>",
 "details": ["<colour>", "<item type>", "<fabric or texture>", "<pattern>", "<neckline, sleeve, fit or other cut detail>", "<gender or age group>"]}
Leave out details you cannot see. Use plain words, no brand names unless a logo is clearly visible.`;

export async function readPhoto(base64: string, mime: string, audience: Audience = "any"): Promise<PhotoRead> {
  const who = audience === "any" ? "" : `\nThe shopper is buying for: ${audience}. Write the query for that group.`;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const data = await getJSON(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT + who }, { inline_data: { mime_type: mime, data: base64 } }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
      }),
    },
  );
  const text: string = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
  const json = JSON.parse(text.replace(/^```(json)?|```$/g, "").trim());
  if (!json.query) throw new Error("Gemini could not identify a clothing item in the photo");
  return { query: String(json.query), details: (json.details ?? []).map(String).filter(Boolean) };
}

// Pick brand, item, fabric, gender and size out of listing titles, in one call.
// Answers are checked against each title in lib/details.ts before use.
export async function readTitles(titles: string[]): Promise<Record<string, unknown>[]> {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const prompt = `For each numbered product title from an Indian shopping site, copy out these fields using ONLY words that appear in that title (null if the title doesn't say it; never guess):
brand, item (the product type, e.g. "tank top"), fabric (e.g. "cotton", "ribbed"), gender ("Women", "Men", "Girls", "Boys", "Kids" or "Unisex"), size (only if a size is written in the title).
Reply with a JSON array, one object per title, in the same order.

${titles.map((t, i) => `${i + 1}. ${t}`).join("\n")}`;
  const data = await getJSON(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      }),
    },
  );
  const text: string = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "[]";
  const arr = JSON.parse(text.replace(/^```(json)?|```$/g, "").trim());
  return Array.isArray(arr) ? arr : [];
}
