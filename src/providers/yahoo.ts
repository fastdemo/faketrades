import type {
  AssetProvider,
  Candle,
  Quote,
  RangeKey,
  SearchResult,
} from "./types";

/**
 * Yahoo Finance chart API — keyless, no signup, generous limits.
 * No CORS headers on Yahoo, so browser calls go through a proxy.
 * Try direct (works in some embed contexts) then fall back to proxies.
 *
 * Data is delayed ~15 min for display purposes; quotes are labeled
 * delayed in the UI. Good enough for a paper-trading game.
 */

const YAHOO = "https://query1.finance.yahoo.com";
const PROXIES = [
  // cors.dev public demo proxy
  (u: string) => `https://proxy.cors.dev/${u}`,
  // allorigins (raw)
  (u: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
];

async function fetchJson(url: string): Promise<unknown> {
  let lastErr: unknown = null;
  const targets = [url, ...PROXIES.map((p) => p(url))];
  for (const t of targets) {
    try {
      const res = await fetch(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as unknown;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("fetch failed");
}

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

function toQuote(symbol: string, json: YahooChartResponse): Quote {
  const r = json.chart.result?.[0];
  const meta = r?.meta ?? {};
  const q = r?.indicators?.quote?.[0];
  const closes = (q?.close ?? []).filter((v): v is number => v != null);
  const price =
    meta.regularMarketPrice ?? closes[closes.length - 1] ?? NaN;
  const prevClose =
    meta.chartPreviousClose ?? meta.previousClose ?? closes[closes.length - 2] ?? price;
  const opens = (q?.open ?? []).filter((v): v is number => v != null);
  const highs = (q?.high ?? []).filter((v): v is number => v != null);
  const lows = (q?.low ?? []).filter((v): v is number => v != null);
  const vols = (q?.volume ?? []).filter((v): v is number => v != null);

  const name =
    meta.longName ?? meta.shortName ?? symbol.replace(/-USD$/, "");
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
    delayed: true, // Yahoo display data via proxy is delayed
    exchange: meta.exchangeName,
  };
}

export class YahooProvider implements AssetProvider {
  readonly id = "yahoo";
  readonly label = "Yahoo Finance (delayed)";

  async quote(symbol: string): Promise<Quote> {
    const sym = symbol.trim().toUpperCase();
    const json = (await fetchJson(
      `${YAHOO}/v8/finance/chart/${encodeURIComponent(sym)}?range=2d&interval=1d`
    )) as YahooChartResponse;
    if (json.chart.error) throw new Error(json.chart.error.description ?? "quote failed");
    if (!json.chart.result?.[0]) throw new Error(`No data for ${sym}`);
    return toQuote(sym, json);
  }

  async quotes(symbols: string[]): Promise<Quote[]> {
    const out: Quote[] = [];
    // Yahoo v8 chart is per-symbol; small batches sequentially to be proxy-friendly
    for (const s of symbols) {
      try {
        out.push(await this.quote(s));
      } catch {
        // skip failures — caller keeps stale row
      }
    }
    return out;
  }

  async candles(symbol: string, range: RangeKey): Promise<Candle[]> {
    const sym = symbol.trim().toUpperCase();
    const { range: r, interval } = RANGE_MAP[range];
    const json = (await fetchJson(
      `${YAHOO}/v8/finance/chart/${encodeURIComponent(sym)}?range=${r}&interval=${interval}`
    )) as YahooChartResponse;
    const res = json.chart.result?.[0];
    if (!res) return [];
    const ts = res.timestamp ?? [];
    const q = res.indicators?.quote?.[0];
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

  async search(query: string): Promise<SearchResult[]> {
    const q = query.trim();
    if (!q) return [];
    const json = (await fetchJson(
      `https://query2.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=8&newsCount=0`
    )) as {
      quotes?: Array<{ symbol?: string; longname?: string; shortname?: string; quoteType?: string; exchDisp?: string }>;
    };
    return (json.quotes ?? [])
      .filter((x) => x.symbol)
      .map((x) => ({
        symbol: x.symbol as string,
        name: x.longname ?? x.shortname ?? (x.symbol as string),
        kind: (x.quoteType === "ETF" ? "etf" : "stock") as SearchResult["kind"],
        exchange: x.exchDisp,
      }));
  }
}
