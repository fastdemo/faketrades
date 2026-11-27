# faketrades — agent rules

This file is project-local. Global rules live in `~/.config/opencode/AGENTS.md`.

## Deploy vs commit policy (owner rule)

- **Always keep the live site fresh.** After finishing a change, build locally
  (`npm run build`) and deploy to GitHub Pages so
  https://fastdemo.github.io/faketrades/ reflects the latest working tree.
  Preferred: `gh run watch` the Pages workflow or push the built `dist/`
  through whatever deploy path is configured — but the site must end up live.
- **Never `git commit` or `git push` unless the user explicitly says so**
  in that message (e.g. "commit", "push", "commit and push").
  Editing files, building, and deploying the site are NOT permission to commit.
- When work is done without a commit request, report what changed and suggest
  a commit message. Let the user decide.

## Stack notes

- Vite SPA + React + Tailwind v4 + shadcn-style components, `base: '/faketrades/'`.
- Clean URLs via `BrowserRouter basename="/faketrades"` + `public/404.html`
  fallback (sessionStorage redirect restore in `index.html`). Do NOT
  reintroduce HashRouter.
- Market data: `src/providers/market-data.ts` (`MarketDataProvider` singleton
  in `src/providers/instance.ts`) — Stooq → Yahoo/proxy → Finnhub fan-out.
  Finnhub key in `localStorage ft:finnhub:key`, managed in `DataSourceBadge`.
- Game state: `src/game/engine.ts` (pure) + `src/game/store.ts` (zustand),
  persisted to `localStorage faketrades.v1`.
- Charts: lightweight-charts v5 (`addSeries(CandlestickSeries)`), single-mount
  pattern in `StockChart` — do not re-create the chart per data update.
