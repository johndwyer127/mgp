# Shopping Dashboard

A private dashboard for tracking product searches across Google Shopping, eBay, and Etsy. Supports multiple named profiles, saved searches with price filters, and cross-device sync.

## Setup

```bash
npm install
cp .env.local.example .env.local
# fill in your API keys and AUTH_PASSWORD
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — you'll be prompted to log in.

## Environment Variables

| Variable | Purpose |
|---|---|
| `AUTH_PASSWORD` | Shared login password |
| `SERPER_API_KEY` | Google Shopping (via Serper.dev) |
| `ETSY_API_KEY` | Etsy listings |
| `EBAY_CLIENT_ID` | eBay OAuth2 client ID |
| `EBAY_CLIENT_SECRET` | eBay OAuth2 client secret |
| `KV_REST_API_URL` | Vercel KV — for cross-device sync (auto-injected on Vercel; run `vercel env pull` locally) |
| `KV_REST_API_TOKEN` | Vercel KV token |

Without `KV_REST_API_URL`, data is stored locally in `data/profiles.json`.

## Commands

```bash
npm run dev      # Start dev server
npm run build    # Production build
npm run lint     # ESLint check
```
