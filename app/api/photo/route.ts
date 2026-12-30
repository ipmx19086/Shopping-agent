// Photo search: Gemini reads the photo and writes a query, the agent ranks
// what the stores have. If the photo is also at a public URL, Google Lens adds
// visual look-alike matches.
import { NextResponse } from "next/server";
import { SetupError, lookalikes, search } from "@/lib/agent";
import { readPhoto } from "@/lib/providers/gemini";
import { asAudience } from "@/lib/audience";
import { linkImage, publicHttps, type LinkImage } from "@/lib/links";

export const runtime = "nodejs";
const MAX_BYTES = 6 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("photo");
    const imageUrl = String(form.get("imageUrl") ?? "").trim();
    const stores = String(form.get("stores") ?? "").split(",").filter(Boolean);
    const audience = asAudience(form.get("audience"));
    const opts = { stores, audience, maxPrice: Number(form.get("maxPrice")) || undefined, minRating: Number(form.get("minRating")) || undefined };

    let photo: { query: string; details: string[] };
    // A pasted link (image, Instagram, YouTube or any page) becomes a picture.
    let linked: LinkImage | null = null;
    if (process.env.GEMINI_API_KEY) {
      let bytes: Buffer, mime: string;
      if (file instanceof File && file.size) {
        if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photo is over 6 MB. Try a smaller one." }, { status: 413 });
        bytes = Buffer.from(await file.arrayBuffer());
        mime = file.type || "image/jpeg";
      } else if (imageUrl) {
        linked = await linkImage(imageUrl);
        if (!publicHttps(linked.imageUrl)) throw new Error("That link's picture isn't on a public https address.");
        const r = await fetch(linked.imageUrl, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error(`Couldn't download the picture from that link (${r.status}).`);
        bytes = Buffer.from(await r.arrayBuffer());
        if (bytes.length > MAX_BYTES) return NextResponse.json({ error: "That picture is over 6 MB." }, { status: 413 });
        mime = r.headers.get("content-type")?.split(";")[0] || "image/jpeg";
        if (!mime.startsWith("image/")) throw new Error("That link didn't lead to a picture.");
      } else {
        return NextResponse.json({ error: "Add a photo, or paste an image, Instagram or YouTube link." }, { status: 400 });
      }
      photo = await readPhoto(bytes.toString("base64"), mime, audience, linked?.caption);
    } else {
      return NextResponse.json({ error: "Photo search isn't connected: this deployment can't see GEMINI_API_KEY. Add it in Vercel → Settings → Environment Variables (tick Production), then redeploy." }, { status: 503 });
    }

    // Google Lens finds the same item by its look when the picture has a public address.
    const lensUrl = linked?.imageUrl ?? null;
    const [result, alike] = await Promise.all([
      search(photo.query, opts),
      lensUrl ? lookalikes(lensUrl).catch(() => []) : Promise.resolve([]),
    ]);
    return NextResponse.json({
      ...result,
      photo: { ...photo, image: linked?.imageUrl, source: linked?.source },
      // Shops only: social posts (often the very post that was pasted) aren't products.
      lookalikes: alike.filter((o) => !/instagram|facebook|pinterest|youtube|tiktok|threads|twitter|x\.com|reddit/i.test(`${o.storeName} ${o.link}`)).slice(0, 12),
      searchesUsed: result.searchesUsed + (lensUrl ? 1 : 0),
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: e instanceof SetupError ? 503 : 502 });
  }
}
