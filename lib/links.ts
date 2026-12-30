// Turn a pasted link into a picture to search with: a direct image link,
// an Instagram post or reel, a YouTube video or short, or any page that
// names a preview image (og:image). Free: no API keys, public pages only.

export type LinkImage = { imageUrl: string; caption: string; source: "image" | "instagram" | "youtube" | "page" };

const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const PREVIEW_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

// Only public https addresses, never this server's own network.
export function publicHttps(u: string): boolean {
  try {
    const { protocol, hostname } = new URL(u);
    return protocol === "https:" && hostname.includes(".") && !/^(\d+\.){3}\d+$|^\[|localhost|\.local$|\.internal$/i.test(hostname);
  } catch {
    return false;
  }
}

export function youtubeId(u: string): string | null {
  try {
    const url = new URL(u);
    const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
    if (host === "youtu.be") return url.pathname.slice(1).split("/")[0] || null;
    if (host !== "youtube.com" && host !== "youtube-nocookie.com") return null;
    if (url.searchParams.get("v")) return url.searchParams.get("v");
    const m = url.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{6,})/);
    return m ? m[2] : null;
  } catch {
    return null;
  }
}

export function instagramCode(u: string): string | null {
  try {
    const url = new URL(u);
    if (!/(^|\.)instagram\.com$/.test(url.hostname)) return null;
    const m = url.pathname.match(/\/(p|reel|reels|tv)\/([\w-]{5,})/);
    return m ? m[2] : null;
  } catch {
    return null;
  }
}

const decode = (s: string) =>
  s.replace(/\\u0026/g, "&").replace(/\\\//g, "/").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

function meta(html: string, prop: string): string | null {
  const a = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']+)["']`, "i"));
  const b = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
  const v = a?.[1] ?? b?.[1];
  return v ? decode(v) : null;
}

async function page(url: string, ua: string): Promise<string | null> {
  try {
    const r = await fetch(url, { headers: { "User-Agent": ua, "Accept-Language": "en-IN,en;q=0.9" }, redirect: "follow", signal: AbortSignal.timeout(12000) });
    return r.ok ? await r.text() : null;
  } catch {
    return null;
  }
}

async function reachable(url: string): Promise<boolean> {
  try {
    const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8000) });
    return r.ok;
  } catch {
    return false;
  }
}

async function youtube(id: string, link: string): Promise<LinkImage> {
  let imageUrl = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  if (!(await reachable(imageUrl))) imageUrl = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  let caption = "";
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link)}`, { signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const j = await r.json();
      caption = [j.title, j.author_name && `by ${j.author_name}`].filter(Boolean).join(" ");
    }
  } catch {}
  return { imageUrl, caption, source: "youtube" };
}

async function instagram(code: string, link: string): Promise<LinkImage> {
  // 1. The public embed page carries the post's picture and caption.
  const embed = await page(`https://www.instagram.com/p/${code}/embed/captioned/`, BROWSER_UA);
  if (embed) {
    const img =
      embed.match(/class="EmbeddedMediaImage"[^>]*src="([^"]+)"/)?.[1] ??
      embed.match(/<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]*src="([^"]+)"/)?.[1] ??
      embed.match(/"display_url"\s*:\s*"([^"]+)"/)?.[1] ??
      embed.match(/"thumbnail_src"\s*:\s*"([^"]+)"/)?.[1];
    if (img) {
      const cap = embed.match(/class="Caption"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
      return { imageUrl: decode(img), caption: decode(cap.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()), source: "instagram" };
    }
  }
  // 2. The post page's preview tags, as shown to link-preview bots.
  for (const ua of [PREVIEW_UA, BROWSER_UA]) {
    const html = await page(link, ua);
    const img = html && meta(html, "og:image");
    if (img) return { imageUrl: img, caption: meta(html, "og:description") ?? meta(html, "og:title") ?? "", source: "instagram" };
  }
  throw new Error("Instagram didn't share this post's picture. It may be private or need a login. Save a screenshot of the post and upload it instead.");
}

// Any link: work out which kind it is and find its picture.
export async function linkImage(link: string): Promise<LinkImage> {
  if (!publicHttps(link)) throw new Error("Paste a full https link, like https://www.instagram.com/p/… or https://youtu.be/…");
  const yt = youtubeId(link);
  if (yt) return youtube(yt, link);
  const ig = instagramCode(link);
  if (ig) return instagram(ig, link);
  if (/\.(jpe?g|png|webp|gif|avif)(\?|$)/i.test(new URL(link).pathname)) return { imageUrl: link, caption: "", source: "image" };
  // Unknown: an image itself, or a page with a preview image.
  try {
    const r = await fetch(link, { headers: { "User-Agent": BROWSER_UA }, redirect: "follow", signal: AbortSignal.timeout(12000) });
    const type = r.headers.get("content-type") ?? "";
    if (type.startsWith("image/")) return { imageUrl: link, caption: "", source: "image" };
    if (r.ok && type.includes("html")) {
      const html = await r.text();
      const img = meta(html, "og:image") ?? meta(html, "twitter:image");
      if (img) return { imageUrl: new URL(img, link).toString(), caption: meta(html, "og:title") ?? "", source: "page" };
    }
  } catch {}
  throw new Error("Couldn't find a picture at that link. Try a direct image link, an Instagram post, a YouTube video, or upload a photo.");
}
