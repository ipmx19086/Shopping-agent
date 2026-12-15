// Photo search: Gemini reads the photo and writes a query, the agent ranks
// what the stores have. If the photo is also at a public URL, Google Lens adds
// visual look-alike matches.
import { NextResponse } from "next/server";
import { SetupError, lookalikes, provider, search } from "@/lib/agent";
import { readPhoto } from "@/lib/providers/gemini";
import { asAudience } from "@/lib/audience";

export const runtime = "nodejs";
const MAX_BYTES = 6 * 1024 * 1024;

// Only fetch public https images, never this server's own network.
function publicHttps(u: string): boolean {
  try {
    const { protocol, hostname } = new URL(u);
    return protocol === "https:" && hostname.includes(".") && !/^(\d+\.){3}\d+$|^\[|localhost|\.local$|\.internal$/i.test(hostname);
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("photo");
    const imageUrl = String(form.get("imageUrl") ?? "").trim();
    const stores = String(form.get("stores") ?? "").split(",").filter(Boolean);
    const audience = asAudience(form.get("audience"));
    const opts = { stores, audience, maxPrice: Number(form.get("maxPrice")) || undefined, minRating: Number(form.get("minRating")) || undefined };

    let photo: { query: string; details: string[] };
    if (process.env.GEMINI_API_KEY) {
      let bytes: Buffer, mime: string;
      if (file instanceof File && file.size) {
        if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photo is over 6 MB. Try a smaller one." }, { status: 413 });
        bytes = Buffer.from(await file.arrayBuffer());
        mime = file.type || "image/jpeg";
      } else if (publicHttps(imageUrl)) {
        const r = await fetch(imageUrl, { signal: AbortSignal.timeout(15000) });
        if (!r.ok) throw new Error(`Couldn't download that image (${r.status}).`);
        bytes = Buffer.from(await r.arrayBuffer());
        if (bytes.length > MAX_BYTES) return NextResponse.json({ error: "That image is over 6 MB." }, { status: 413 });
        mime = r.headers.get("content-type")?.split(";")[0] || "image/jpeg";
      } else {
        return NextResponse.json({ error: "Add a photo or an https image link." }, { status: 400 });
      }
      photo = await readPhoto(bytes.toString("base64"), mime, audience);
    } else if (provider() === "demo") { // only with DEMO_MODE=1
      photo = { query: "women red ribbed cotton tank top", details: ["red", "tank top", "ribbed cotton", "solid", "scoop neck, sleeveless", "women"] };
    } else {
      return NextResponse.json({ error: "Photo search isn't connected: this deployment can't see GEMINI_API_KEY. Add it in Vercel → Settings → Environment Variables (tick Production), then redeploy." }, { status: 503 });
    }

    const [result, alike] = await Promise.all([
      search(photo.query, opts),
      publicHttps(imageUrl) ? lookalikes(imageUrl).catch(() => []) : Promise.resolve([]),
    ]);
    if (!process.env.GEMINI_API_KEY) result.note = "DEMO_MODE is on: the photo wasn't read; sample reading and listings.";
    return NextResponse.json({ ...result, photo, lookalikes: alike.slice(0, 12), searchesUsed: result.searchesUsed + (publicHttps(imageUrl) && provider() !== "demo" ? 1 : 0) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: e instanceof SetupError ? 503 : 502 });
  }
}
