<img src="src/assets/logo.svg" alt="faketrades icon" width="128" height="128" />

# faketrades

Fake money on the real stock market. A $5,000 paper-trading game with real market quotes — no signup, no risk, just trading.

**Live site:** `https://faketrades.fastdemo.workers.dev/` on all platforms. For the best iOS experience, go to 'Safari > Share > Add to Home Screen'.

## Preview

<img src="preview.png" alt="faketrades preview" width="800" />

*Preview screenshot coming soon — the file above is a placeholder.*

## Highlights

* **Paper trading** - Start with $5,000 of fake money, buy and sell real US stocks and ETFs.
* **Real quotes** - Live-ish prices through a Cloudflare Worker proxy to Yahoo Finance, with optional Finnhub key for real-time.
* **Order types** - Market fills instantly; limit and stop orders rest as pending and fill automatically on live ticks.
* **Watchlist** - Star symbols, track day change, jump to any stock.
* **Portfolio** - Avg cost, unrealized/realized P&L, allocation donut, and an equity curve rebuilt from your trades.
* **Command palette** - `⌘K`/`Ctrl+K` spotlight search for symbols and pages.
* **Charts** - Modern line chart by default with a candles option, per-symbol ranges from 1D to 5Y.
* **Settings** - Auto/light/dark theme, chart style, Finnhub key, and one-click game reset.
* **Persistence** - Everything lives in localStorage; nothing leaves your browser except market-data fetches.
* **Compatibility** - Works on phone, tablet, and desktop with touch and cursor friendly designs.
* **PWA-ish** - Installable on supported browsers where practical.

## Quick start

```bash
npm install
npm run dev     # http://localhost:5173
npm run build   # typecheck + production build
npx wrangler deploy
```

No backend is required for the game itself. The same Cloudflare Worker serves `dist` and proxies Yahoo Finance where the browser cannot due to CORS.

## Tech

* **Frontend** - React 19, TypeScript, Vite, Tailwind CSS v4
* **UI** - shadcn-style components on Radix primitives, sonner toasts, lucide icons
* **Charts** - lightweight-charts v5 (area line + candlesticks), single-mount pattern
* **State** - Zustand store over a pure game engine, no heavy framework
* **Storage** - localStorage for prefs and game state
* **Data** - Yahoo Finance chart/search through a Worker proxy, Stooq daily CSV fallback, optional Finnhub real-time key
* **Worker** - Cloudflare Worker serves the same `dist` and proxies market data where the browser cannot due to CORS

## Development phases

**Completed**

* [x] Phase 1 - Foundation, routing, design system, and hosting setup
* [x] Phase 2 - Paper-trading engine: $5,000 cash, market/limit/stop orders, fills, P&L
* [x] Phase 3 - Real market data: Yahoo proxy, Stooq fallback, Finnhub live key
* [x] Phase 4 - Charts, watchlist, portfolio, allocation, and equity curve
* [x] Phase 5 - Command palette, settings, themes, and responsive polish

**Up next**

* [ ] Crypto tab via the provider interface
* [ ] Polymarket tab via the Gamma API
* [ ] Leaderboard (needs a backend)

## Disclaimer

Paper-trading game. Delayed data, fake money, not investment advice!
