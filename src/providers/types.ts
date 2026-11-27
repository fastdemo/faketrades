/**
 * AssetProvider — one interface for every market-data source.
 * v1: YahooProvider (keyless, via CORS proxy).
 * Future: FinnhubProvider, CryptoProvider (CoinGecko/Binance),
 * PolymarketProvider (Gamma API). Swap without touching the game engine.
 */

export type AssetKind = "stock" | "etf" | "crypto" | "market";

export interface Quote {
  symbol: string;
  name: string;
  kind: AssetKind;
  currency: string;
  /** last traded price */
  price: number;
  /** previous close — basis for day change */
  prevClose: number;
  change: number;
  changePct: number;
  dayOpen: number;
  dayHigh: number;
  dayLow: number;
  /** may be absent on providers without volume (e.g. Finnhub quote) */
  volume?: number;
  marketCap?: number;
  /** ms epoch of the quote; provider time */
  asOf: number;
  /** true when we know the quote is delayed / stale */
  delayed: boolean;
  exchange?: string;
}

export interface Candle {
  time: number; // seconds epoch (lightweight-charts UTCTimestamp)
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export type RangeKey = "1D" | "5D" | "1M" | "6M" | "1Y" | "5Y";

export interface SearchResult {
  symbol: string;
  name: string;
  kind: AssetKind;
  exchange?: string;
}

export interface AssetProvider {
  readonly id: string;
  readonly label: string;
  quote(symbol: string): Promise<Quote>;
  quotes(symbols: string[]): Promise<Quote[]>;
  candles(symbol: string, range: RangeKey): Promise<Candle[]>;
  search(query: string): Promise<SearchResult[]>;
}
