import { MarketDataProvider } from "./market-data";

/** Shared singleton — one cache + one Finnhub key across the app. */
export const dataProvider = new MarketDataProvider();
