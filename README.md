# Shopping agent

Tell it what you want ("red tank top") or show it a photo. It searches Amazon,
Flipkart, Myntra and Ajio (plus Meesho, Nykaa Fashion and Tata CLiQ if you
turn them on), then ranks every listing by **value**: trusted quality per rupee.

Runs free on live data only. If a key is missing, the app names it instead of
showing anything made up. Open `/api/status` on the site to see which keys the
deployment can see (yes/no only).

## Where listings come from

| Store | Source | Title | Button opens |
| --- | --- | --- | --- |
| Amazon | SerpApi Amazon search (amazon.in) | the store's own | the product page |
| Flipkart | SerpApi Flipkart search | the store's own | the product page |
| Myntra, Ajio, others | Google Shopping | from the store's product feed | the store's search for that exact title |

With SerpApi a query costs one search per direct store plus one for Google
Shopping (3 with the default stores). Repeat searches within an hour are free.
If a direct search fails, that store's Google Shopping listings are used.
With only a Serper key, everything comes from Google Shopping.

## How the best pick is chosen

1. **Search:** one Google Shopping search for India, kept to the stores you chose.
   "Search each store separately" adds one search per store that came back thin.
2. **Trusted rating:** a Bayesian average pulls ratings with few reviews toward
   3.9★, so 4.8★ from 6 reviews ranks below 4.3★ from 12,000.
3. **Price score:** each price against the median of the results. The median
   scores 50, half the median 100, double the median 0.
4. **Value score** = 45% quality + 35% price + 20% popularity (number of reviews), out of 100. Listings with fewer than 20 reviews never top the list. Tunable in `lib/rank.ts`.

## Photo search ("find this exact item")

- **Upload a photo:** Google Gemini (free tier) reads it, names the colour, item,
  fabric, pattern and cut, and writes the search. The agent ranks what the stores have.
- **Paste an image link** as well: Google Lens adds visual look-alike matches.

## Free keys

| Key | What it does | Free allowance | Get it |
| --- | --- | --- | --- |
| `SERPER_API_KEY` | Google Shopping and Lens results | 2,500 searches, one time, no card | https://serper.dev |
| `SERPAPI_API_KEY` | Same, used if Serper isn't set | small monthly quota, no card | https://serpapi.com |
| `GEMINI_API_KEY` | Reads photos | free tier, no card | https://aistudio.google.com/apikey |

Set one search key. Free allowances change; check each site.

## Every listing is described the same way

Brand · Item · Fabric · Gender · Size · Site, taken only from the store's own
title (rules in `lib/details.ts`; Gemini helps pick the words out, and each
answer is kept only if the title really says it). The title itself is shown
word for word. Search listings rarely state a size, so Size usually reads
"pick on site". Each brand shows at most 3 listings so one brand can't fill
the list.

## Why not the stores' own APIs?

- **Myntra, Ajio:** no public product API.
- **Amazon:** the Creators API (successor to PA-API 5) is free but only for
  approved Amazon Associates who have made qualifying sales.
- **Flipkart:** the Affiliate API is free for approved affiliates.

Once you're approved, add a provider in `lib/providers/` returning `Offer[]`
and call it from `lib/agent.ts`.

## Run it

```bash
npm install
cp .env.example .env.local   # add your keys
npm run dev                  # http://localhost:3000
npm test                     # ranking tests
```

## Deploy free

Import the repo on [Vercel](https://vercel.com/new) (Hobby plan is free) and add
the same keys under Project → Settings → Environment Variables.

## Layout

```
app/page.tsx            search UI
app/api/search          text search
app/api/photo           photo search
lib/agent.ts            search, filter to chosen stores, rank
lib/rank.ts             value score
lib/stores.ts           store list and matching
lib/providers/          serper, serpapi, gemini
```
