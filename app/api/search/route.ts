import { NextResponse } from "next/server";
import { SetupError, search } from "@/lib/agent";
import { asAudience } from "@/lib/audience";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const b = await req.json();
    const query = String(b.query ?? "").trim().slice(0, 120);
    if (!query) return NextResponse.json({ error: "Tell me what you're looking for." }, { status: 400 });
    const result = await search(query, {
      stores: Array.isArray(b.stores) ? b.stores.map(String) : undefined,
      maxPrice: Number(b.maxPrice) || undefined,
      minRating: Number(b.minRating) || undefined,
      deep: Boolean(b.deep),
      audience: asAudience(b.audience),
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: e instanceof SetupError ? 503 : 502 });
  }
}
