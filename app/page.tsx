"use client";
import { useEffect, useRef, useState } from "react";
import { STORES, storeName } from "@/lib/stores";
import type { Offer, Scored, SearchResult } from "@/lib/types";
import { AUDIENCES, asAudience, type Audience } from "@/lib/audience";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
// Where a listing is sold: one of our stores, or a brand's own store.
const site = (o: Offer) => (o.store === "other" ? o.storeName || "brand store" : storeName(o.store));
const EXAMPLES = ["red tank top", "white linen shirt men", "black block heels", "denim jacket women"];

// Same six fields, same order, on every listing. Values come only from the
// store's own title; anything the title doesn't state shows as "not listed".
function Spec({ o }: { o: Offer }) {
  const d = o.details;
  const rows: [string, string | null | undefined][] = [
    ["Brand", d?.brand], ["Item", d?.item], ["Fabric", d?.fabric], ["Gender", d?.gender], ["Size", d?.size], ["Site", site(o)],
  ];
  return (
    <dl className="spec">
      {rows.map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd className={v ? "" : "nl"}>{v || (k === "Size" ? "pick on site" : "not listed")}</dd></div>
      ))}
    </dl>
  );
}

// Store's title word for word, brand in bold; brand added in front only if
// the title doesn't start with it.
function Title({ o }: { o: Offer }) {
  const b = o.details?.brand;
  if (b && o.title.toLowerCase().startsWith(b.toLowerCase())) return <><b className="bn">{o.title.slice(0, b.length)}</b>{o.title.slice(b.length)}</>;
  return <><b className="bn">{b ?? "Brand not listed"}</b> · {o.title}</>;
}

// Price as the store shows it: the original price (MRP) struck through,
// then the price after discount and the discount. Stores that list no MRP
// get the price alone with "no discount listed".
function Price({ o, big }: { o: Offer; big?: boolean }) {
  const off = o.mrp && o.mrp > o.price ? Math.round((1 - o.price / o.mrp) * 100) : 0;
  return (
    <span className={big ? "pr big" : "pr"}>
      {off > 0 && <s className="was" title="Original price (MRP)">{inr(o.mrp!)}</s>}
      <b className="now">{inr(o.price)}</b>
      {off > 0 ? <span className="off">{off}% off</span> : <span className="nod">no discount listed</span>}
    </span>
  );
}

function Pic({ src, alt, label }: { src: string | null; alt: string; label: string }) {
  const [bad, setBad] = useState(false);
  return <div className="pic">{src && !bad ? <img src={src} alt={alt} loading="lazy" onError={() => setBad(true)} /> : label}</div>;
}

export default function Home() {
  const [mode, setMode] = useState<"text" | "photo">("text");
  const [query, setQuery] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [stores, setStores] = useState<string[]>(STORES.filter((s) => s.default).map((s) => s.id));
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [audience, setAudience] = useState<Audience>("any");
  const deep = false; // per-store searches spend the free allowance fast; off for trials
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<SearchResult | null>(null);
  const resultsRef = useRef<HTMLElement>(null);

  // Remember the shopper's store picks and filters.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("sa-prefs") || "{}");
      if (Array.isArray(s.stores) && s.stores.length) setStores(s.stores);
      if (s.maxPrice) setMaxPrice(s.maxPrice);
      if (s.minRating) setMinRating(s.minRating);
      if (s.audience) setAudience(asAudience(s.audience));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("sa-prefs", JSON.stringify({ stores, maxPrice, minRating, audience })); } catch {}
  }, [stores, maxPrice, minRating, audience]);

  const toggle = (id: string) => setStores((s) => (s.includes(id) ? (s.length > 1 ? s.filter((x) => x !== id) : s) : [...s, id]));

  function pick(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setPreview((p) => { if (p) URL.revokeObjectURL(p); return URL.createObjectURL(f); });
  }

  async function run(q?: string) {
    setErr("");
    setBusy(true);
    try {
      let r: Response;
      if (mode === "text") {
        const text = (q ?? query).trim();
        if (!text) { setErr("Type what you're looking for, like “red tank top”."); return; }
        if (q) setQuery(q);
        r = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: text, stores, maxPrice, minRating, deep, audience }) });
      } else {
        if (!file && !imageUrl.trim()) { setErr("Add a photo, or paste a link to one."); return; }
        const fd = new FormData();
        if (file) fd.append("photo", file);
        fd.append("imageUrl", imageUrl.trim());
        fd.append("stores", stores.join(","));
        fd.append("maxPrice", maxPrice);
        fd.append("minRating", minRating);
        fd.append("audience", audience);
        r = await fetch("/api/photo", { method: "POST", body: fd });
      }
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Search failed");
      setRes(data);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const best = res?.best;
  return (
    <>
      <header className="band">
        <div className="wrap">
          <h1>Shopping agent</h1>
          <p className="lede">Say what you want or show a photo. I check every store you pick and bring back the one that gives the most trusted quality for the money.</p>
          <div className="tabs" role="group" aria-label="Search by">
            <button type="button" aria-pressed={mode === "text"} onClick={() => setMode("text")}>Describe it</button>
            <button type="button" aria-pressed={mode === "photo"} onClick={() => setMode("photo")}>Use a photo</button>
          </div>
          <form className="ask" onSubmit={(e) => { e.preventDefault(); run(); }}>
            {mode === "text" ? (
              <input id="q" type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. red tank top" aria-label="What are you looking for?" autoComplete="off" />
            ) : (
              <>
                <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
                  {preview ? <img src={preview} alt="Your photo" /> : null}
                  <span>{file ? file.name : "Choose or drop a photo of the item"}</span>
                  <input id="photo" type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
                </label>
                <input id="imgurl" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="or paste an image link (adds look-alike matches)" aria-label="Image link" />
              </>
            )}
            <button className="go" disabled={busy}>{busy ? "Searching…" : "Find the best"}</button>
          </form>
          <div className="opts" role="group" aria-label="Shopping for">
            <span className="for">For</span>
            {AUDIENCES.map((a) => (
              <button key={a.id} type="button" className="chip" aria-pressed={audience === a.id} onClick={() => setAudience(a.id)}>{a.label}</button>
            ))}
          </div>
          <div className="opts">
            {STORES.map((s) => (
              <button key={s.id} type="button" className="chip" aria-pressed={stores.includes(s.id)} onClick={() => toggle(s.id)}>{s.name}</button>
            ))}
          </div>
          <div className="opts">
            <label>Max price ₹<input id="max" type="number" min="0" step="50" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="any" /></label>
            <label>Min rating
              <select id="minr" value={minRating} onChange={(e) => setMinRating(e.target.value)}>
                <option value="">any</option><option value="3.5">3.5★+</option><option value="4">4★+</option><option value="4.3">4.3★+</option>
              </select>
            </label>
          </div>
        </div>
      </header>

      <main className="band" ref={resultsRef}>
        <div className="wrap">
          {err && <p className="note err" role="alert">{err}</p>}
          {res?.note && <p className="note">{res.note}</p>}

          {!res && !err && (
            <section>
              <h3>Try one</h3>
              <div className="opts" style={{ marginTop: 0, marginBottom: 28 }}>
                {EXAMPLES.map((x) => (
                  <button key={x} type="button" className="chip" style={{ color: "var(--ink)", borderColor: "var(--line)" }} onClick={() => { setMode("text"); run(x); }}>{x}</button>
                ))}
              </div>
              <h3>How the pick is made</h3>
              <div className="how">
                <div><b>1. Search the stores</b><p>One Google Shopping search for India, kept to the stores you chose.</p></div>
                <div><b>2. Trust the rating</b><p>Ratings with few reviews are pulled toward average, so 4.8★ from 6 reviews loses to 4.3★ from 12,000.</p></div>
                <div><b>3. Weigh the price</b><p>Each price is compared with the typical price in the results.</p></div>
                <div><b>4. Score the value</b><p>45% trusted rating, 35% price, 20% number of reviews, out of 100. Items with under 20 reviews never take the top spot.</p></div>
              </div>
            </section>
          )}

          {res?.photo && (
            <div className="read" aria-label="What I saw in the photo">
              <b>I saw:</b>{res.photo.details.map((d) => <span key={d}>{d}</span>)}<b>Searched for “{res.photo.query}”</b>
            </div>
          )}

          {res && !res.photo && res.query && <p className="searched">Searched for “{res.query}”</p>}
          {res?.stats && Object.keys(res.stats.otherStores).length > 0 && (
                <p className="searched">Also found {Object.values(res.stats.otherStores).reduce((a, b) => a + b, 0)} listings on stores you didn't pick ({Object.entries(res.stats.otherStores).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k).join(", ")}).</p>
              )}

          {res && !best && <p className="note">Nothing matched. Try fewer words, more stores or a higher max price.</p>}

          {best && (
            <section className="best" aria-label="Best value">
              <Pic src={best.image} alt={best.title} label={best.storeName} />
              <div>
                <span className="pill">Best value · {best.score}/100</span>
                <p className="brand">{best.details?.brand ?? "Brand not listed"}</p>
                <h2>{best.title}</h2>
                <div><Price o={best} big /> <span className="store">on {site(best)}</span></div>
                <Spec o={best} />
                <p className="why">{best.why}</p>
                <a className="buy" href={best.link} target="_blank" rel="noopener noreferrer">{best.linkKind === "store-search" ? "Find on" : "View on"} {site(best)}</a>
                <div className="meter">
                  {[["Quality", best.quality], ["Price", best.priceScore], ["Value", best.score]].map(([k, v]) => (
                    <div className="m" key={k as string}><span>{k}</span><span className="tr"><i style={{ width: `${v}%` }} /></span><b>{v}</b></div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {res && Object.keys(res.bestPerStore).length > 1 && (
            <section>
              <h3>Best on each store</h3>
              <div className="stores">
                {Object.values(res.bestPerStore).map((s: Scored) => (
                  <a key={s.store} className="sc" href={s.link} target="_blank" rel="noopener noreferrer">
                    <span>{site(s)} · {s.details?.brand ?? "brand not listed"}</span><Price o={s} />
                    <span>{s.rating ? `${s.rating}★ · ${(s.reviews ?? 0).toLocaleString("en-IN")} reviews` : "no ratings"} · score {s.score}</span>
                  </a>
                ))}
              </div>
            </section>
          )}

          {res?.lookalikes && res.lookalikes.length > 0 && (
            <section>
              <h3>Look-alike matches</h3>
              <div className="alike">
                {res.lookalikes.map((o: Offer, i) => (
                  <a key={o.link + i} href={o.link} target="_blank" rel="noopener noreferrer">
                    <Pic src={o.image} alt={o.title} label={o.storeName} />
                    <span>{o.title}</span><b>{o.price ? inr(o.price) : o.storeName}</b>
                  </a>
                ))}
              </div>
            </section>
          )}

          {res && res.results.length > 1 && (
            <section>
              <h3>All {res.results.length} results, best value first</h3>
              {res.brand ? <p className="searched">Showing only <b>{res.brand}</b> listings, because your search names that brand.</p> : null}
              {res.hiddenByBrand ? <p className="searched">Showing the best 3 from each brand; {res.hiddenByBrand} more listing{res.hiddenByBrand > 1 ? "s" : ""} from the same brands left out.</p> : null}
              <ol className="list">
                {res.results.map((o) => (
                  <li key={o.link} className="row">
                    <Pic src={o.image} alt={o.title} label={site(o)} />
                    <div>
                      <a className="t" href={o.link} target="_blank" rel="noopener noreferrer"><Title o={o} /></a>
                      <Spec o={o} />
                      <div className="s">{o.why}</div>
                    </div>
                    <div className="r"><Price o={o} /><span className="score" title="Value score out of 100">{o.score}</span></div>
                  </li>
                ))}
              </ol>
              <p className="s" style={{ color: "var(--mut)", fontSize: 14 }}>Searches used: {res.searchesUsed} · Source: {res.provider === "serper" ? "Serper (Google Shopping)" : "SerpApi (Google Shopping)"}</p>
            </section>
          )}
        </div>
      </main>
      <footer className="band"><div className="wrap">Amazon and Flipkart listings come straight from those stores: their own titles, prices and product pages. Other stores' listings come from Google Shopping; their buttons open the store's search for that exact title. Prices change, so check the store before you buy.</div></footer>
    </>
  );
}
