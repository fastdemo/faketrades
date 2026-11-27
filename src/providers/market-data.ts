import type {
  AssetProvider,
  Candle,
  Quote,
  RangeKey,
  SearchResult,
} from "./types";

/**
 * Multi-source data layer. The browser can only reliably reach:
 *   1. /api/yahoo (our Worker proxy → Yahoo chart + search) — primary
 *   2. Stooq direct (usually blocked by their browser check) — best-effort
 *   3. Finnhub (if user key set, CORS-open, real-time) — opportunistic
 *   4. allorigins (CORS-open proxy) — last resort
 *
 * Every fetch races with a short timeout and failures fall through fast,
 * so the UI shows stale data with a reason instead of "loading…" forever.
 * The last failure is recorded on (globalThis as any).__ftLastError for the
 * status line.
 */

const FINNHUB_KEY_LOCAL = "ft:finnhub:key";

export function getFinnhubKey(): string | null {
  try {
    return localStorage.getItem(FINNHUB_KEY_LOCAL) || null;
  } catch {
    return null;
  }
}

export function setFinnhubKey(key: string | null) {
  try {
    if (key) localStorage.setItem(FINNHUB_KEY_LOCAL, key.trim());
    else localStorage.removeItem(FINNHUB_KEY_LOCAL);
  } catch {
    /* ignore */
  }
}

const WORKER_YAHOO = (u: string) => `/api/yahoo?u=${encodeURIComponent(u)}`;
const ALLORIGINS = (u: string) =>
  `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`;

export function lastDataError(): string | null {
  try {
    return (globalThis as unknown as { __ftLastError?: string }).__ftLastError ?? null;
  } catch {
    return null;
  }
}

function noteError(e: unknown) {
  try {
    (globalThis as unknown as { __ftLastError?: string }).__ftLastError =
      e instanceof Error ? e.message : String(e);
  } catch {
    /* ignore */
  }
}

/** Fetch with a hard timeout (default 8s — free relays hang, never fail fast). */
async function fetchTimeout(url: string, timeoutMs = 8_000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

/** Fetch JSON trying each URL in order; first 200 with valid JSON wins. */
async function fetchJsonFirst(urls: string[], timeoutMs = 8_000): Promise<unknown> {
  let lastErr: unknown = new Error("no sources");
  for (const u of urls) {
    try {
      const res = await fetchTimeout(u, timeoutMs);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || text.length < 10) throw new Error("empty response");
      return JSON.parse(text) as unknown;
    } catch (e) {
      lastErr = e;
      noteError(e);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("all sources failed");
}

async function fetchTextFirst(urls: string[], timeoutMs = 8_000): Promise<string> {
  let lastErr: unknown = new Error("no sources");
  for (const u of urls) {
    try {
      const res = await fetchTimeout(u, timeoutMs);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text || text.length < 10) throw new Error("empty response");
      return text;
    } catch (e) {
      lastErr = e;
      noteError(e);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("all sources failed");
}

// ---------------------------------------------------------------- Stooq ---

function stooqSym(symbol: string): string | null {
  const s = symbol.trim().toUpperCase();
  if (s.includes(".")) return null; // already exchange-qualified? skip
  // Stooq US tickers need .us suffix
  if (/^[A-Z^]+$/.test(s)) return `${s.toLowerCase()}.us`;
  if (/^[A-Z0-9.\-=]+$/.test(s)) return `${s.toLowerCase()}.us`;
  return null;
}

interface StooqRow {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function parseStooqCsv(csv: string): StooqRow[] {
  const lines = csv.trim().split("\n");
  if (lines.length < 2) return [];
  const rows: StooqRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const p = lines[i].split(",");
    if (p.length < 6) continue;
    const [date, o, h, l, c, v] = p;
    const open = Number(o);
    if (!Number.isFinite(open)) continue;
    // Stooq uses "N/D" for missing
    if (c.trim() === "N/D") continue;
    rows.push({
      date: date.trim(),
      open,
      high: Number(h),
      low: Number(l),
      close: Number(c),
      volume: Number(v) || 0,
    });
  }
  return rows;
}

function dateToEpochSec(dateStr: string): number {
  // YYYY-MM-DD → noon UTC to dodge TZ edges
  return Math.floor(new Date(`${dateStr}T12:00:00Z`).getTime() / 1000);
}

// --------------------------------------------------------------- Yahoo ---

const YAHOO = "https://query1.finance.yahoo.com";
const YAHOO_SEARCH = "https://query2.finance.yahoo.com";

interface YahooChartResponse {
  chart: {
    result?: Array<{
      meta?: {
        symbol?: string;
        longName?: string;
        shortName?: string;
        currency?: string;
        exchangeName?: string;
        instrumentType?: string;
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: (number | null)[];
          high?: (number | null)[];
          low?: (number | null)[];
          close?: (number | null)[];
          volume?: (number | null)[];
        }>;
        adjclose?: Array<{ adjclose?: (number | null)[] }>;
      };
    }>;
    error?: { code?: string; description?: string };
  };
}

const RANGE_MAP: Record<RangeKey, { range: string; interval: string }> = {
  "1D": { range: "1d", interval: "5m" },
  "5D": { range: "5d", interval: "15m" },
  "1M": { range: "1mo", interval: "1d" },
  "6M": { range: "6mo", interval: "1d" },
  "1Y": { range: "1y", interval: "1wk" },
  "5Y": { range: "5y", interval: "1wk" },
};

function yahooToQuote(symbol: string, json: YahooChartResponse): Quote {
  const r = json.chart.result?.[0];
  const meta = r?.meta ?? {};
  const q = r?.indicators?.quote?.[0];
  const closes = (q?.close ?? []).filter((v): v is number => v != null);
  const price = meta.regularMarketPrice ?? closes[closes.length - 1] ?? NaN;
  const prevClose =
    meta.chartPreviousClose ?? meta.previousClose ?? closes[closes.length - 2] ?? price;
  const opens = (q?.open ?? []).filter((v): v is number => v != null);
  const highs = (q?.high ?? []).filter((v): v is number => v != null);
  const lows = (q?.low ?? []).filter((v): v is number => v != null);
  const vols = (q?.volume ?? []).filter((v): v is number => v != null);
  const name = meta.longName ?? meta.shortName ?? symbol.replace(/-USD$/, "");
  const type = (meta.instrumentType ?? "").toUpperCase();
  const kind = symbol.endsWith("-USD")
    ? "crypto"
    : type === "ETF"
      ? "etf"
      : "stock";
  return {
    symbol: symbol.toUpperCase(),
    name,
    kind,
    currency: meta.currency ?? "USD",
    price,
    prevClose,
    change: price - prevClose,
    changePct: prevClose ? ((price - prevClose) / prevClose) * 100 : 0,
    dayOpen: opens[0] ?? price,
    dayHigh: highs.length ? Math.max(...highs) : price,
    dayLow: lows.length ? Math.min(...lows) : price,
    volume: vols.reduce((a, b) => a + b, 0),
    asOf: Date.now(),
    delayed: true,
    exchange: meta.exchangeName,
  };
}

function yahooToCandles(json: YahooChartResponse): Candle[] {
  const res = json.chart.result?.[0];
  if (!res) return [];
  const ts = res.timestamp ?? [];
  const q = res?.indicators?.quote?.[0];
  const candles: Candle[] = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q?.open?.[i];
    const h = q?.high?.[i];
    const l = q?.low?.[i];
    const c = q?.close?.[i];
    if (o == null || h == null || l == null || c == null) continue;
    candles.push({
      time: ts[i],
      open: o,
      high: h,
      low: l,
      close: c,
      volume: q?.volume?.[i] ?? undefined,
    });
  }
  return candles;
}

// ------------------------------------------------------------- Finnhub ---

interface FinnhubQuote {
  c?: number; // current
  pc?: number; // prev close
  o?: number; // open
  h?: number; // high
  l?: number; // low
  t?: number; // unix time
}

interface FinnhubCandleRes {
  s?: string; // ok | no_data
  t?: number[];
  o?: number[];
  h?: number[];
  l?: number[];
  c?: number[];
  v?: number[];
}

interface FinnhubProfile {
  name?: string;
  ticker?: string;
  exchange?: string;
  currency?: string;
}

const FINNHUB_RANGE_SEC: Record<RangeKey, { sec: number; res: string }> = {
  "1D": { sec: 2 * 86400, res: "5" },
  "5D": { sec: 7 * 86400, res: "15" },
  "1M": { sec: 40 * 86400, res: "D" },
  "6M": { sec: 200 * 86400, res: "D" },
  "1Y": { sec: 400 * 86400, res: "W" },
  "5Y": { sec: 6 * 365 * 86400, res: "W" },
};

// ------------------------------------------------------------ directory ---

const DIRECTORY: SearchResult[] = [
  { symbol: "AAPL", name: "Apple Inc.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "MSFT", name: "Microsoft Corp.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "NVDA", name: "NVIDIA Corp.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "TSLA", name: "Tesla Inc.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "AMZN", name: "Amazon.com Inc.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "META", name: "Meta Platforms Inc.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "GOOGL", name: "Alphabet Inc. Class A", kind: "stock", exchange: "Nasdaq" },
  { symbol: "GOOG", name: "Alphabet Inc. Class C", kind: "stock", exchange: "Nasdaq" },
  { symbol: "AMD", name: "Advanced Micro Devices", kind: "stock", exchange: "Nasdaq" },
  { symbol: "NFLX", name: "Netflix Inc.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "SPY", name: "SPDR S&P 500 ETF", kind: "etf", exchange: "NYSE" },
  { symbol: "QQQ", name: "Invesco QQQ Trust", kind: "etf", exchange: "Nasdaq" },
  { symbol: "DIA", name: "SPDR Dow Jones Industrial", kind: "etf", exchange: "NYSE" },
  { symbol: "IWM", name: "iShares Russell 2000", kind: "etf", exchange: "NYSE" },
  { symbol: "JPM", name: "JPMorgan Chase", kind: "stock", exchange: "NYSE" },
  { symbol: "V", name: "Visa Inc.", kind: "stock", exchange: "NYSE" },
  { symbol: "JNJ", name: "Johnson & Johnson", kind: "stock", exchange: "NYSE" },
  { symbol: "WMT", name: "Walmart Inc.", kind: "stock", exchange: "NYSE" },
  { symbol: "DIS", name: "Walt Disney Co.", kind: "stock", exchange: "NYSE" },
  { symbol: "NFLX", name: "Netflix Inc.", kind: "stock", exchange: "Nasdaq" },
  { symbol: "COIN", name: "Coinbase Global", kind: "stock", exchange: "Nasdaq" },
  { symbol: "PLTR", name: "Palantir Technologies", kind: "stock", exchange: "Nasdaq" },
  { symbol: "SOFI", name: "SoFi Technologies", kind: "stock", exchange: "Nasdaq" },
];

// ---------------------------------------------------------------- main ---

export class MarketDataProvider implements AssetProvider {
  readonly id = "multi";
  readonly label = "Multi-source (live when key set, else delayed)";

  get live(): boolean {
    return !!getFinnhubKey();
  }

  // -- quotes -----------------------------------------------------------

  async quote(symbol: string): Promise<Quote> {
    const sym = symbol.trim().toUpperCase();
    const key = getFinnhubKey();
    // 1) Worker proxy → Yahoo (most reliable from the browser)
    try {
      const url = `${YAHOO}/v8/finance/chart/${encodeURIComponent(sym)}?range=2d&interval=1d`;
      const json = (await fetchJsonFirst([WORKER_YAHOO(url)], 9_000)) as YahooChartResponse;
      if (json.chart?.error) throw new Error(json.chart.error.description ?? "quote failed");
      if (!json.chart?.result?.[0]) throw new Error(`No data for ${sym}`);
      return yahooToQuote(sym, json);
    } catch {
      /* fall through */
    }
    // 2) Finnhub real-time when key present
    if (key) {
      try {
        return await this.finnhubQuote(sym, key);
      } catch {
        // fall through to delayed sources
      }
    }
    // 3) Stooq daily (best-effort — often browser-blocked)
    try {
      const q = await this.stooqQuote(sym);
      if (q) return q;
    } catch {
      /* fall through */
    }
    // 4) allorigins last resort
    const fallbackUrl = `${YAHOO}/v8/finance/chart/${encodeURIComponent(sym)}?range=2d&interval=1d`;
    const json = (await fetchJsonFirst([ALLORIGINS(fallbackUrl)])) as YahooChartResponse;
    if ((json as YahooChartResponse).chart?.error)
      throw new Error((json as YahooChartResponse).chart.error?.description ?? "quote failed");
    if (!(json as YahooChartResponse).chart?.result?.[0]) throw new Error(`No data for ${sym}`);
    return yahooToQuote(sym, json as YahooChartResponse);
  }

  async quotes(symbols: string[]): Promise<Quote[]> {
    const key = getFinnhubKey();
    // Finnhub handles batches natively-ish (parallel, generous 60/min)
    if (key) {
      const out = await Promise.all(
        symbols.map((s) => this.finnhubQuote(s.trim().toUpperCase(), key).catch(() => null))
      );
      const ok = out.filter((q): q is Quote => q !== null);
      if (ok.length) {
        // backfill any misses from delayed sources
        const missing = symbols.filter((s) => !ok.some((q) => q.symbol === s.toUpperCase()));
        for (const m of missing) {
          try {
            ok.push(await this.quote(m));
          } catch {
            /* skip */
          }
        }
        return ok;
      }
    }
    // Stooq batch: one CSV per symbol, CORS-open, fast
    const out: Quote[] = [];
    await Promise.all(
      symbols.map(async (s) => {
        try {
          const q = await this.stooqQuote(s.trim().toUpperCase());
          if (q) out.push(q);
        } catch {
          /* handled below */
        }
      })
    );
    // 2) Worker proxy → Yahoo for anything Stooq missed (fast, parallel)
    const have = new Set(out.map((q) => q.symbol));
    const stillMissing = symbols.filter((s) => !have.has(s.toUpperCase()));
    if (stillMissing.length) {
      const yahooResults = await Promise.all(
        stillMissing.map(async (s) => {
          try {
            return await this.quote(s);
          } catch {
            return null;
          }
        })
      );
      for (const q of yahooResults) {
        if (q) {
          out.push(q);
          have.add(q.symbol);
        }
      }
    }
    // 3) allorigins last resort for anything still missing
    for (const s of symbols) {
      if (have.has(s.toUpperCase())) continue;
      try {
        const url = `${YAHOO}/v8/finance/chart/${encodeURIComponent(s.trim().toUpperCase())}?range=2d&interval=1d`;
        const json = (await fetchJsonFirst([ALLORIGINS(url)], 9_000)) as YahooChartResponse;
        if (json.chart?.result?.[0]) {
          const q = yahooToQuote(s.trim().toUpperCase(), json);
          out.push(q);
          have.add(q.symbol);
        }
      } catch {
        /* skip — caller keeps stale */
      }
    }
    return out;
  }

  private async stooqQuote(sym: string): Promise<Quote | null> {
    const ss = stooqSym(sym);
    if (!ss) return null;
    const url = `https://stooq.com/q/d/l/?s=${ss}&i=d`;
    const csv = await fetchTextFirst([url], 10_000);
    const rows = parseStooqCsv(csv);
    if (rows.length === 0) return null;
    const last = rows[rows.length - 1];
    const prev = rows.length > 1 ? rows[rows.length - 2] : last;
    const dir = DIRECTORY.find((d) => d.symbol === sym);
    return {
      symbol: sym,
      name: dir?.name ?? sym,
      kind: dir?.kind ?? "stock",
      currency: "USD",
      price: last.close,
      prevClose: prev.close,
      change: last.close - prev.close,
      changePct: prev.close ? ((last.close - prev.close) / prev.close) * 100 : 0,
      dayOpen: last.open,
      dayHigh: last.high,
      dayLow: last.low,
      volume: last.volume,
      asOf: Date.now(),
      delayed: true,
      exchange: dir?.exchange ?? "NYSE/Nasdaq",
    };
  }

  private async finnhubQuote(sym: string, key: string): Promise<Quote> {
    const [q, p] = await Promise.all([
      fetchJsonFirst([`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(sym)}&token=${key}`]) as Promise<FinnhubQuote>,
      fetchJsonFirst([`https://finnhub.io/api/v1/stock/profile2?symbol=${encodeURIComponent(sym)}&token=${key}`]).catch(() => null) as Promise<FinnhubProfile | null>,
    ]);
    if (q.c == null || q.c <= 0) throw new Error(`No Finnhub data for ${sym}`);
    const price = q.c;
    const prev = q.pc ?? price;
    return {
      symbol: sym,
      name: p?.name ?? sym,
      kind: "stock",
      currency: p?.currency ?? "USD",
      price,
      prevClose: prev,
      change: price - prev,
      changePct: prev ? ((price - prev) / prev) * 100 : 0,
      dayOpen: q.o ?? price,
      dayHigh: q.h ?? price,
      dayLow: q.l ?? price,
      asOf: (q.t ?? Date.now() / 1000) * 1000,
      delayed: false, // real-time
      exchange: p?.exchange,
    };
  }

  // -- candles ----------------------------------------------------------

  async candles(symbol: string, range: RangeKey): Promise<Candle[]> {
    const sym = symbol.trim().toUpperCase();
    // Prefer Worker proxy → Yahoo (best granularity + reliability)…
    const { range: r, interval } = RANGE_MAP[range];
    const url = `${YAHOO}/v8/finance/chart/${encodeURIComponent(sym)}?range=${r}&interval=${interval}`;
    try {
      const json = (await fetchJsonFirst([WORKER_YAHOO(url)], 9_000)) as YahooChartResponse;
      const out = yahooToCandles(json);
      if (out.length >= 2) return out;
      throw new Error("too few candles");
    } catch {
      // …fall back to allorigins → Yahoo, then Stooq daily, then Finnhub.
    }
    try {
      const json = (await fetchJsonFirst([ALLORIGINS(url)], 9_000)) as YahooChartResponse;
      const out = yahooToCandles(json);
      if (out.length >= 2) return out;
    } catch {
      /* fall through */
    }
    if (range === "1M" || range === "6M" || range === "1Y" || range === "5Y") {
      try {
        const out = await this.stooqCandles(sym);
        if (out.length >= 2) return out;
      } catch {
        /* fall through */
      }
    }
    const key = getFinnhubKey();
    if (key) return this.finnhubCandles(sym, range, key);
    throw new Error("chart sources unavailable — retry shortly");
  }

  private async stooqCandles(sym: string): Promise<Candle[]> {
    const ss = stooqSym(sym);
    if (!ss) throw new Error("unsupported symbol");
    const csv = await fetchTextFirst([`https://stooq.com/q/d/l/?s=${ss}&i=d`], 12_000);
    return parseStooqCsv(csv).map((r) => ({
      time: dateToEpochSec(r.date),
      open: r.open,
      high: r.high,
      low: r.low,
      close: r.close,
      volume: r.volume,
    }));
  }

  private async finnhubCandles(sym: string, range: RangeKey, key: string): Promise<Candle[]> {
    const { sec, res } = FINNHUB_RANGE_SEC[range];
    const to = Math.floor(Date.now() / 1000);
    const from = to - sec;
    const json = (await fetchJsonFirst([
      `https://finnhub.io/api/v1/stock/candle?symbol=${encodeURIComponent(sym)}&resolution=${res}&from=${from}&to=${to}&token=${key}`,
    ])) as FinnhubCandleRes;
    if (json.s !== "ok" || !json.t?.length) throw new Error(`No Finnhub candles for ${sym}`);
    const out: Candle[] = [];
    for (let i = 0; i < json.t.length; i++) {
      if (json.o?.[i] == null || json.h?.[i] == null || json.l?.[i] == null || json.c?.[i] == null) continue;
      out.push({
        time: json.t[i],
        open: json.o[i] as number,
        high: json.h[i] as number,
        low: json.l[i] as number,
        close: json.c[i] as number,
        volume: json.v?.[i],
      });
    }
    return out;
  }

  // -- search -----------------------------------------------------------

  async search(query: string): Promise<SearchResult[]> {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    // directory first — instant, never fails
    const dirHits = DIRECTORY.filter(
      (d) => d.symbol.includes(q) || d.name.toUpperCase().includes(q)
    ).slice(0, 5);
    // Yahoo live search via Worker proxy for the long tail
    try {
      const url = `${YAHOO_SEARCH}/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`;
      const json = (await fetchJsonFirst([WORKER_YAHOO(url), ALLORIGINS(url)], 8_000)) as {
        quotes?: Array<{ symbol?: string; longname?: string; shortname?: string; quoteType?: string; exchDisp?: string }>;
      };
      const live = (json.quotes ?? [])
        .filter((x) => x.symbol)
        .map((x) => ({
          symbol: x.symbol as string,
          name: x.longname ?? x.shortname ?? (x.symbol as string),
          kind: (x.quoteType === "ETF" ? "etf" : "stock") as SearchResult["kind"],
          exchange: x.exchDisp,
        }));
      const seen = new Set(dirHits.map((d) => d.symbol));
      return [...dirHits, ...live.filter((r) => !seen.has(r.symbol))].slice(0, 8);
    } catch {
      return dirHits;
    }
  }
}
