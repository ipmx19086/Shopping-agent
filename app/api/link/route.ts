// Shows which picture a pasted link leads to (Instagram, YouTube, image or
// page), so the photo tab can preview it before searching. No keys needed.
import { NextResponse } from "next/server";
import { linkImage } from "@/lib/links";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("url")?.trim() ?? "";
  try {
    const found = await linkImage(url);
    return NextResponse.json({ imageUrl: found.imageUrl, source: found.source, caption: found.caption.slice(0, 300) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
