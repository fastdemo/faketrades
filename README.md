# faketrades

Fake money on the stock market. Start with **$5,000** of paper money and trade real stocks with live (delayed) market data.

Live site: https://fastdemo.github.io/faketrades/

## How it works

- **Real data, fake money** — quotes and charts come from Yahoo Finance (keyless, delayed ~15 min). All cash, positions, and orders are simulated.
- **$5,000 starting cash**, whole shares, long-only.
- **Market orders** fill instantly at the last price. **Limit / stop orders** rest as pending (GTC) and fill automatically when the live price touches them.
- Game state persists in `localStorage` — reset anytime from the header button.

## Tech

Vite + React 19 + Tailwind v4 + shadcn-style components + Zustand + lightweight-charts. HashRouter for zero-config GitHub Pages hosting. `base: '/faketrades/'`.

Market data goes through a `AssetProvider` interface (`src/providers/types.ts`), so future sources — Finnhub key, crypto (CoinGecko/Binance), Polymarket (Gamma API) — can be added without touching the game engine.

## Develop

```bash
npm install
npm run dev     # local dev
npm run build   # typecheck + production build
```

Pushing to `main` auto-deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Disclaimer

Paper-trading game. Delayed data, fake money, not investment advice.
