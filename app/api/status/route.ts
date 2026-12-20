// Which keys this deployment can see (yes/no only, never the values).
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const has = (k: string) => Boolean(process.env[k]?.trim());
  const search = has("SERPER_API_KEY") ? "serper" : has("SERPAPI_API_KEY") ? "serpapi" : null;
  return NextResponse.json({
    liveSearch: search ? `connected (${search})` : "NOT connected: add SERPAPI_API_KEY or SERPER_API_KEY and redeploy",
    photoSearch: has("GEMINI_API_KEY") ? "connected (gemini)" : "NOT connected: add GEMINI_API_KEY and redeploy",
    geminiModel: process.env.GEMINI_MODEL?.trim() || "automatic (newest stable Flash)",
  });
}
