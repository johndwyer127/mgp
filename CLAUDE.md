@AGENTS.md

## Commands

```bash
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # ESLint check
```

## Stack

- **Framework**: Next.js 16.2.0 (App Router) — see `node_modules/next/dist/docs/` before editing
- **UI**: React 19.2.4 + Tailwind CSS v4 (via `@tailwindcss/postcss`)
- **Language**: TypeScript 5, path alias `@/*` → project root
- **Fonts**: Geist Sans + Geist Mono (loaded in `app/layout.tsx`)
- **Drag-and-drop**: `@dnd-kit/core` + `@dnd-kit/sortable` + `@dnd-kit/utilities`

### Required environment variables

| Variable | Used in | Purpose |
|---|---|---|
| `SERPER_API_KEY` | `lib/google.ts` | Serper API for Google Shopping |
| `ETSY_API_KEY` | `lib/etsy.ts` | Etsy OpenAPI v3 |
| `EBAY_CLIENT_ID` | `lib/ebay.ts` | eBay OAuth2 client ID |
| `EBAY_CLIENT_SECRET` | `lib/ebay.ts` | eBay OAuth2 client secret |

## Architecture

**Data flow**: User creates a search in `AddSearchModal` → `page.tsx` POSTs to `/api/profiles/[id]/widgets` → server appends `SavedSearch` to `data/profiles.json` → on refresh, `handleRefresh` calls `/api/search/<source>` → results stored in `resultsCache` state (never written to server).

**Two-layer persistence**:
- *Search definitions* (query, source, filters, rows, order): server-side in `data/profiles.json` via `lib/profiles.ts` (Node `fs`). Never stored in localStorage.
- *Results cache* (`results` + `lastFetched`): ephemeral — React state only, also mirrored to localStorage under `shopping-dashboard-results-cache` so results survive page reloads. Cleared per-widget on remove; never cleared on profile switch.

**Profile system**: Multiple named profiles, each with their own searches. Active profile tracked in `data/profiles.json` as `activeProfileId`. Profile switcher in header. "New Profile" option at bottom of dropdown uses `window.prompt`. Switching profiles updates state and calls `PATCH /api/profiles`.

**Migration**: On first mount, if active profile has 0 searches and localStorage (`shopping-dashboard-widgets`) is non-empty, the old widgets are bulk-migrated via `PATCH /api/profiles/[id]/widgets` (strips `results`/`lastFetched`), then localStorage is cleared.

**No auto-refresh**: Results start empty on every page load (only the cached localStorage results are shown immediately). User must explicitly refresh.

**Drag-and-drop reordering**: `DndContext` + `SortableContext` wrap the widget list in `page.tsx`. `useSortable` is used inside `SearchWidget`. On `dragEnd`, `arrayMove` reorders searches in state, then `PATCH /api/profiles/[id]/widgets` persists the new order. Activation constraint: 8px movement to prevent accidental drags.

**Error propagation**: API route → `fetchResults()` in `page.tsx` (throws on non-OK) → `handleRefresh` in `page.tsx` (re-throws) → `handleRefresh` in `SearchWidget.tsx` (catches, sets `error` state, shows inline error + retry UI).

**eBay token caching**: `lib/ebay.ts` keeps a module-level `tokenCache` object. Tokens are reused until expiry minus 60s buffer, avoiding a new OAuth round-trip per search.

**Widget rows setting**: `rows` field on `SavedSearch` (default 1). Controls a CSS grid with `grid-template-rows: repeat(N, auto)` and `grid-auto-flow: column` so cards flow column-first with horizontal scroll. Persisted via `PATCH /api/profiles/[id]/widgets/[widgetId]`.

## File Map

### App

**`app/layout.tsx`** — 33 lines
Root layout. Loads Geist Sans + Geist Mono fonts. Sets page metadata (title: "Shopping Dashboard"). Applies `antialiased` class on `<html>`.

**`app/page.tsx`** — 286 lines
Main dashboard. Client component (`'use client'`).

State:
- `profilesState: ProfilesState | null` — loaded from `GET /api/profiles` on mount
- `resultsCache: Record<string, { results, lastFetched }>` — initialized from localStorage, persisted on every update via `useEffect`
- `mounted: boolean` — gates rendering to avoid SSR hydration mismatch

Key functions:
- `fetchResults(source, query, filters)` — builds query params, calls `/api/search/<source>`, throws on non-OK
- `handleRefresh(id)` — looks up search in active profile, fetches results, updates `resultsCache`
- `handleAdd(query, source, filters)` — POSTs new search, appends to local state, triggers refresh
- `handleRemove(id)` — DELETEs widget, removes from state and `resultsCache`
- `handleUpdateSettings(id, {rows})` — PATCHes individual widget, updates local state
- `handleProfileChange(value)` — switches active profile (PATCH) or creates new one (POST + prompt); does NOT clear resultsCache
- `handleDragEnd(event)` — reorders with `arrayMove`, updates state, PATCHes full searches array

Merged widget view (lines ~170–175): `activeProfile.searches.map(s => ({ ...s, results: resultsCache[s.id]?.results ?? [], lastFetched: ... }))` — `SearchWidget` always receives the merged `SearchWidgetType`.

Layout: sticky header with profile `<select>` + "Add Search" button; `DndContext > SortableContext > flex-col` widget list; `AddSearchModal` overlay.

**`app/globals.css`** — 27 lines
Tailwind v4 import + CSS variables for light/dark theme (`--background`, `--foreground`).

### API Routes

**`app/api/profiles/route.ts`** — 34 lines
- `GET` — returns full `ProfilesState`
- `POST { name }` — creates profile with UUID, appends to list, returns new `Profile`
- `PATCH { activeProfileId }` — validates profile exists, updates active ID, returns updated `ProfilesState`

**`app/api/profiles/[id]/widgets/route.ts`** — 41 lines
- `POST { query, source, filters, id?, createdAt? }` — appends `SavedSearch` to profile (optional id/createdAt for migration); returns `SavedSearch`
- `PATCH { searches: SavedSearch[] }` — replaces entire searches array; used for drag reorder and bulk migration; returns updated `Profile`

**`app/api/profiles/[id]/widgets/[widgetId]/route.ts`** — 31 lines
- `PATCH { ...partial }` — shallow-merges patch onto `SavedSearch` (used for `rows` updates); returns updated `SavedSearch`
- `DELETE` — removes search by id; returns updated `Profile`

**`app/api/search/google/route.ts`** — 22 lines
`GET /api/search/google?q=&minPrice=&maxPrice=`
Calls `searchGoogle()`, returns up to 10 results. 400 if `q` missing, 500 on error.

**`app/api/search/etsy/route.ts`** — 22 lines
`GET /api/search/etsy?q=&minPrice=&maxPrice=`
Calls `searchEtsy()`, returns up to 10 results. 400 if `q` missing, 500 on error.

**`app/api/search/ebay/route.ts`** — 23 lines
`GET /api/search/ebay?q=&minPrice=&maxPrice=&condition=`
Calls `searchEbay()`, returns up to 10 results. 400 if `q` missing, 500 on error. `condition` accepts `any`/`new`/`used`.

### Components

**`components/SearchWidget.tsx`** — 253 lines
Widget card for one saved search.
Props: `widget: SearchWidgetType`, `onRefresh`, `onRemove`, `onUpdateSettings: (id, {rows}) => Promise<void>`
State: `refreshing`, `confirmDelete`, `showSettings`, `error`

- Uses `useSortable(widget.id)` from @dnd-kit; applies `transform`, `transition`, `opacity: 0.4` while dragging
- Header: drag handle (6-dot grip, right side with controls) + query title + source/filter/count meta + settings gear + X button
- Settings panel: inline in header row when `showSettings` — "Rows" label with − count + buttons
- Confirm-delete banner: inline below header, mutually exclusive with settings panel
- Results area: skeleton pulse (6 × rows cards) while loading; red error + retry; "No results yet / Fetch now" for empty; CSS grid of `ProductCard` otherwise
- Grid style (inline): `grid-template-rows: repeat(rows, auto)`, `grid-auto-flow: column`, `grid-auto-columns: max-content`, `overflow-x-auto`
- Footer: relative timestamp via `formatLastFetched()` + spinning refresh button
- Color palette: secondary text at `gray-500`, icons at `gray-400` resting / `gray-700` hover

Constants: `SOURCE_LABELS` maps source keys to display names. `formatLastFetched` returns "Just updated" / "Xm ago" / "Xh ago" / "Xd ago" / "Never updated".

**`components/AddSearchModal.tsx`** — 153 lines
Modal for creating a new search.
Props: `onAdd(query, source, filters)`, `onClose()`
- Default source: `'google'`
- Condition dropdown only rendered when `source === 'ebay'`
- Submit disabled if query is empty; backdrop click closes modal
- Price inputs coerce to number on submit

**`components/ProductCard.tsx`** — 44 lines
Single product result card.
Props: `product: Product`
- Vertical card: `w-44`, image `aspect-[2/3]` with Next.js `<Image fill unoptimized>` + hover scale-105
- "No image" placeholder if `product.image` is falsy
- Price formatted via `Intl.NumberFormat` with `product.currency` (defaults to USD)
- Optional `condition` badge (uppercase, `text-[10px]`)

### Lib

**`lib/types.ts`** — 47 lines
All exported interfaces:
- `Product`: `id, title, price, currency, image, url, condition?`
- `WidgetFilters`: `minPrice?, maxPrice?, condition?: 'any'|'new'|'used'`
- `SearchWidget`: runtime merge of SavedSearch + results — `id, query, source, filters, results, lastFetched, createdAt, rows?`
- `SavedSearch`: persisted form — same minus `results` and `lastFetched`, plus `rows?`
- `Profile`: `id, name, searches: SavedSearch[]`
- `ProfilesState`: `profiles: Profile[], activeProfileId: string`

**`lib/profiles.ts`** — 25 lines
Server-only (Node `fs`). Never import from client components.
- `DATA_FILE`: `<cwd>/data/profiles.json`
- `readProfiles()`: reads + parses file; if missing, seeds with a "Mackenzie" profile and writes it
- `writeProfiles(state)`: `JSON.stringify` with 2-space indent + `writeFileSync`

**`lib/storage.ts`** — 40 lines
Legacy localStorage layer. Now used only for migration read on first mount and clearing after migration.
Key: `'shopping-dashboard-widgets'`. All functions SSR-safe. Results cache uses a separate key (`'shopping-dashboard-results-cache'`) managed directly in `page.tsx`.

**`lib/google.ts`** — 42 lines
Serper API (`https://google.serper.dev/shopping`).
`searchGoogle({ q, minPrice?, maxPrice?, limit=10 })` → `Product[]`
- Auth: `X-API-KEY` header (note: old code used `Authorization: Bearer` — current code uses `X-API-KEY`)
- POST body: `{ q, num: limit }`
- Price: strips `/[^0-9.]/g`, parses float
- Image: `imageUrl` → `thumbnailUrl` fallback; link: `link` → `productLink` fallback
- Price filtering applied client-side after fetch

**`lib/etsy.ts`** — 41 lines
Etsy OpenAPI v3 (`https://openapi.etsy.com/v3/application/listings/active`).
`searchEtsy({ q, minPrice?, maxPrice?, limit=10 })` → `Product[]`
- Auth: `x-api-key` header
- Price: `amount / divisor` from price object; currency from `currency_code`
- Image: `images[0].url_570xN`
- Price filtering server-side via `min_price`/`max_price` query params

**`lib/ebay.ts`** — 78 lines
eBay Browse API v1 (`https://api.ebay.com/buy/browse/v1/item_summary/search`).
`searchEbay({ q, minPrice?, maxPrice?, condition?, limit=10 })` → `Product[]`
- Token: module-level `tokenCache`; OAuth2 client credentials to `https://api.ebay.com/identity/v1/oauth2/token`; Basic auth (Base64 `clientId:clientSecret`); reused until expiry minus 60s
- Filter string: `price:[min..max],priceCurrency:USD` + optional `conditions:{NEW|USED}`
- Price defaults: min=0, max=999999 if not specified
- Condition mapping: eBay `'NEW'` → `'New'`, `'USED'` → `'Used'`
- Image: `item.image.imageUrl`

### Data

**`data/profiles.json`** — runtime file, not committed as static
Persistent store for all profiles and searches. Written by `lib/profiles.ts`. Structure: `{ profiles: Profile[], activeProfileId: string }`. Auto-seeded on first run with a "Mackenzie" profile.

### Config

**`next.config.ts`** — 7 lines — minimal, no customizations
**`postcss.config.mjs`** — 7 lines — `@tailwindcss/postcss` plugin
**`tsconfig.json`** — 35 lines — ES2017 target, strict JSX, `@/*` alias, incremental builds
**`eslint.config.mjs`** — 19 lines — Next.js core web vitals + TypeScript rules
**`next-env.d.ts`** — auto-generated, do not edit

### Public

`public/`: default Next.js scaffold SVGs — unused by the app.
