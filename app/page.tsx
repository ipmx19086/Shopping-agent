"use client";
import { useEffect, useRef, useState } from "react";
import { STORES, storeName } from "@/lib/stores";
import type { Offer, Scored, SearchResult } from "@/lib/types";
import { AUDIENCES, asAudience, type Audience } from "@/lib/audience";

const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
// Where a listing is sold: one of our stores, or a brand's own store.
const site = (o: Offer) => (o.store === "other" ? o.storeName || "brand store" : storeName(o.store));
const off = (o: Offer) => (o.mrp && o.mrp > o.price ? Math.round((1 - o.price / o.mrp) * 100) : 0);
const NO_BRAND = "Brand not listed";
// Brands that differ only in capitals ("WOOSTRO", "Woostro") are one brand.
const brandOf = (o: Offer) => {
  const b = o.details?.brand;
  if (!b) return NO_BRAND;
  return b === b.toUpperCase() && b.length > 4 ? b.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : b;
};
const PER_BRAND = 3;

type Filters = { sort: string; min: string; max: string; rating: string; discount: string; brands: string[]; stores: string[]; mix: boolean };
const NO_FILTERS: Filters = { sort: "value", min: "", max: "", rating: "", discount: "", brands: [], stores: [], mix: true };
const SORTS: [string, string][] = [["value", "Best value"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["rating", "Rating"], ["reviews", "Most reviews"], ["discount", "Biggest discount"]];

function sortBy(list: Scored[], how: string): Scored[] {
  const l = list.slice();
  if (how === "price-asc") l.sort((a, b) => a.price - b.price);
  else if (how === "price-desc") l.sort((a, b) => b.price - a.price);
  else if (how === "rating") l.sort((a, b) => b.trustRating - a.trustRating || (b.reviews ?? 0) - (a.reviews ?? 0));
  else if (how === "reviews") l.sort((a, b) => (b.reviews ?? 0) - (a.reviews ?? 0));
  else if (how === "discount") l.sort((a, b) => off(b) - off(a) || b.score - a.score);
  return l; // "value": the server's order
}

const flip = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

// Filters for the results: sort, price, rating, discount, brand and store.
// They work on what came back, so they cost no extra searches.
function FilterPanel({ all, f, set }: { all: Scored[]; f: Filters; set: (f: Filters) => void }) {
  const [allBrands, setAllBrands] = useState(false);
  const count = (key: (o: Scored) => string) => {
    const m = new Map<string, number>();
    for (const o of all) m.set(key(o), (m.get(key(o)) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => (a[0] === NO_BRAND ? 1 : b[0] === NO_BRAND ? -1 : b[1] - a[1]));
  };
  const brands = count(brandOf);
  const stores = count(site);
  const shownBrands = allBrands ? brands : brands.slice(0, 12);
  const active = JSON.stringify({ ...f, sort: "value", mix: true }) !== JSON.stringify(NO_FILTERS);
  return (
    <section className="filters" aria-label="Filter results">
      <div className="frow">
        <label>Sort
          <select value={f.sort} onChange={(e) => set({ ...f, sort: e.target.value })}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Price ₹
          <input type="number" min="0" step="50" placeholder="min" value={f.min} onChange={(e) => set({ ...f, min: e.target.value })} aria-label="Minimum price" />
          <span aria-hidden>to</span>
          <input type="number" min="0" step="50" placeholder="max" value={f.max} onChange={(e) => set({ ...f, max: e.target.value })} aria-label="Maximum price" />
        </label>
        <label>Rating
          <select value={f.rating} onChange={(e) => set({ ...f, rating: e.target.value })}>
            <option value="">any</option><option value="3.5">3.5★ and up</option><option value="4">4★ and up</option><option value="4.3">4.3★ and up</option>
          </select>
        </label>
        <label>Discount
          <select value={f.discount} onChange={(e) => set({ ...f, discount: e.target.value })}>
            <option value="">any</option><option value="10">10% or more</option><option value="30">30% or more</option><option value="50">50% or more</option><option value="70">70% or more</option>
          </select>
        </label>
        {active && <button type="button" className="clear" onClick={() => set({ ...NO_FILTERS, sort: f.sort })}>Clear filters</button>}
      </div>
      {stores.length > 1 && (
        <div className="frow" role="group" aria-label="Store">
          <span className="fl">Store</span>
          {stores.map(([k, n]) => <button key={k} type="button" className="fchip" aria-pressed={f.stores.includes(k)} onClick={() => set({ ...f, stores: flip(f.stores, k) })}>{k} <small>{n}</small></button>)}
        </div>
      )}
      {brands.length > 1 && (
        <div className="frow" role="group" aria-label="Brand">
          <span className="fl">Brand</span>
          {shownBrands.map(([k, n]) => <button key={k} type="button" className="fchip" aria-pressed={f.brands.includes(k)} onClick={() => set({ ...f, brands: flip(f.brands, k) })}>{k} <small>{n}</small></button>)}
          {brands.length > 12 && <button type="button" className="clear" onClick={() => setAllBrands(!allBrands)}>{allBrands ? "Fewer brands" : `All ${brands.length} brands`}</button>}
        </div>
      )}
    </section>
  );
}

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
  const [linkPic, setLinkPic] = useState<{ imageUrl?: string; source?: string; error?: string; loading?: boolean } | null>(null);
  const [stores, setStores] = useState<string[]>(STORES.filter((s) => s.default).map((s) => s.id));
  const [audience, setAudience] = useState<Audience>("any");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<SearchResult | null>(null);
  const [f, setF] = useState<Filters>(NO_FILTERS);
  const resultsRef = useRef<HTMLElement>(null);

  // Remember the shopper's store picks and filters.
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("sa-prefs") || "{}");
      if (Array.isArray(s.stores) && s.stores.length) setStores(s.stores);
      if (s.audience) setAudience(asAudience(s.audience));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem("sa-prefs", JSON.stringify({ stores, audience })); } catch {}
  }, [stores, audience]);

  // Preview the picture behind a pasted link (Instagram, YouTube, image).
  useEffect(() => {
    const u = imageUrl.trim();
    if (!/^https:\/\/\S+\.\S+/.test(u)) { setLinkPic(null); return; }
    setLinkPic({ loading: true });
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/link?url=${encodeURIComponent(u)}`, { signal: ctl.signal })
        .then((r) => r.json()).then((j) => setLinkPic(j)).catch(() => {});
    }, 500);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [imageUrl]);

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
        r = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: text, stores, audience }) });
      } else {
        if (!file && !imageUrl.trim()) { setErr("Add a photo, or paste a link to one."); return; }
        const fd = new FormData();
        if (file) fd.append("photo", file);
        fd.append("imageUrl", imageUrl.trim());
        fd.append("stores", stores.join(","));
        fd.append("audience", audience);
        r = await fetch("/api/photo", { method: "POST", body: fd });
      }
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Search failed");
      setRes(data);
      setF(NO_FILTERS);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // Results after the shopper's filters. The best pick and the best on each
  // store follow the filters too.
  const all = res?.results ?? [];
  const filtered = all.filter((o) =>
    (!f.min || o.price >= Number(f.min)) && (!f.max || o.price <= Number(f.max)) &&
    (!f.rating || (o.rating ?? 0) >= Number(f.rating)) && (!f.discount || off(o) >= Number(f.discount)) &&
    (!f.brands.length || f.brands.includes(brandOf(o))) && (!f.stores.length || f.stores.includes(site(o))));
  const sorted = sortBy(filtered, f.sort);
  // Best value view mixes brands: at most 3 listings from each, unless the
  // shopper picked brands or the search named one.
  const mixing = f.sort === "value" && f.mix && !f.brands.length && !res?.brand;
  const perBrand: Record<string, number> = {};
  const shown = mixing ? sorted.filter((o) => brandOf(o) === NO_BRAND || (perBrand[brandOf(o)] = (perBrand[brandOf(o)] ?? 0) + 1) <= PER_BRAND) : sorted;
  const hidden = sorted.length - shown.length;
  const best = filtered[0] ?? null;
  const bestPerStore: Record<string, Scored> = {};
  for (const o of filtered) if (!bestPerStore[site(o)]) bestPerStore[site(o)] = o;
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
                <input id="imgurl" type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="or paste a link: Instagram post or reel, YouTube video, or an image" aria-label="Instagram, YouTube or image link" />
                {linkPic && (
                  <div className="linkpic" aria-live="polite">
                    {linkPic.loading ? "Opening the link…" : linkPic.error ? <span className="err">{linkPic.error}</span> : (
                      <>{linkPic.imageUrl && <img src={linkPic.imageUrl} alt="Picture from the link" referrerPolicy="no-referrer" />}<span>{linkPic.source === "instagram" ? "Instagram post found" : linkPic.source === "youtube" ? "YouTube video found" : "Picture found"}. Press Find the best.</span></>
                    )}
                  </div>
                )}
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
              {res.photo.image && <img className="src" src={res.photo.image} alt="Picture from your link" referrerPolicy="no-referrer" />}
              <b>{res.photo.source === "instagram" ? "From the Instagram post I saw:" : res.photo.source === "youtube" ? "From the YouTube video I saw:" : "I saw:"}</b>{res.photo.details.map((d) => <span key={d}>{d}</span>)}<b>Searched for “{res.photo.query}”</b>
            </div>
          )}

          {res && !res.photo && res.query && <p className="searched">Searched for “{res.query}”{res.storesNamed?.length ? <> on <b>{res.storesNamed.map((id) => storeName(id)).join(" and ")}</b> only, because your search names {res.storesNamed.length > 1 ? "them" : "it"}</> : null}</p>}
          {res?.stats && Object.keys(res.stats.otherStores).length > 0 && (
                <p className="searched">Also found {Object.values(res.stats.otherStores).reduce((a, b) => a + b, 0)} listings on stores you didn't pick ({Object.entries(res.stats.otherStores).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k).join(", ")}).</p>
              )}

          {all.length > 1 && <FilterPanel all={all} f={f} set={setF} />}

          {res && !all.length && <p className="note">Nothing matched. Try fewer words or more stores.</p>}
          {all.length > 0 && !best && <p className="note">No results match these filters. <button type="button" className="clear" onClick={() => setF({ ...NO_FILTERS, sort: f.sort })}>Clear filters</button></p>}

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

          {Object.keys(bestPerStore).length > 1 && (
            <section>
              <h3>Best on each store</h3>
              <div className="stores">
                {Object.values(bestPerStore).map((s: Scored) => (
                  <a key={site(s)} className="sc" href={s.link} target="_blank" rel="noopener noreferrer">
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

          {shown.length > 0 && (
            <section>
              <h3>{shown.length === all.length ? `All ${all.length} results` : `${shown.length} of ${all.length} results`}, {SORTS.find(([v]) => v === f.sort)![1].toLowerCase()}{f.sort === "value" ? " first" : ""}</h3>
              {res?.brand ? <p className="searched">Showing only <b>{res.brand}</b> listings, because your search names that brand.</p> : null}
              {hidden > 0 ? <p className="searched">Showing the best 3 from each brand; {hidden} more from the same brands. <button type="button" className="clear" onClick={() => setF({ ...f, mix: false })}>Show all</button></p> : null}
              <ol className="list">
                {shown.map((o) => (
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
              <p className="s" style={{ color: "var(--mut)", fontSize: 14 }}>Searches used: {res!.searchesUsed} · Source: {res!.provider === "serper" ? "Serper (Google Shopping)" : "SerpApi (Google Shopping)"}</p>
            </section>
          )}
        </div>
      </main>
      <footer className="band"><div className="wrap">Amazon and Flipkart listings come straight from those stores: their own titles, prices and product pages. Other stores' listings come from Google Shopping; their buttons open the store's search for that exact title. Prices change, so check the store before you buy.</div></footer>
    </>
  );
}
