import { useEffect, useRef, useState } from "react";
import type { AssetProvider, Candle, Quote, RangeKey } from "./types";

interface CacheEntry<T> {
  value: T;
  at: number;
}

/** Tiny TTL cache — keeps Yahoo-via-proxy usable and avoids hammering limits. */
export class TTLCache {
  private map = new Map<string, CacheEntry<unknown>>();
  constructor(private ttlMs: number) {}
  get<T>(key: string): T | null {
    const e = this.map.get(key);
    if (!e) return null;
    if (Date.now() - e.at > this.ttlMs) {
      this.map.delete(key);
      return null;
    }
    return e.value as T;
  }
  /** Return stale value even past TTL — lets UI paint instantly while refreshing. */
  peek<T>(key: string): T | null {
    const e = this.map.get(key);
    return e ? (e.value as T) : null;
  }
  set(key: string, value: unknown) {
    this.map.set(key, { value, at: Date.now() });
  }
}

const quoteCache = new TTLCache(30_000); // 30s quotes
const candleCache = new TTLCache(5 * 60_000); // 5m candles

/**
 * Live quotes for the visible symbols, polled at a UI-friendly rate.
 * Pauses when the tab is hidden. Keeps last-known values on failure.
 */
export function useQuotes(
  provider: AssetProvider,
  symbols: string[],
  opts?: { intervalMs?: number }
) {
  const key = [...symbols].sort().join(",");
  const [quotes, setQuotes] = useState<Map<string, Quote>>(new Map());
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const symbolsRef = useRef<string[]>(symbols);
  symbolsRef.current = symbols;

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    const load = async () => {
      if (document.hidden) return;
      const syms = symbolsRef.current;
      if (!syms.length) return;
      const fresh: Quote[] = [];
      const missing: string[] = [];
      for (const s of syms) {
        const hit = quoteCache.get<Quote>(`q:${s}`);
        if (hit) fresh.push(hit);
        else missing.push(s);
      }
      if (missing.length) {
        try {
          const got = await provider.quotes(missing);
          for (const q of got) {
            quoteCache.set(`q:${q.symbol}`, q);
            fresh.push(q);
          }
          if (alive) setError(null);
        } catch (e) {
          if (alive && fresh.length === 0)
            setError(e instanceof Error ? e.message : "quote failed");
        }
      }
      if (!alive || fresh.length === 0) return;
      setQuotes((prev) => {
        const next = new Map(prev);
        for (const q of fresh) next.set(q.symbol, q);
        return next;
      });
      setUpdatedAt(Date.now());
    };

    void load();
    timer = setInterval(load, opts?.intervalMs ?? 15_000);
    const onVis = () => void load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, key]);

  return { quotes, updatedAt, error };
}

export function useCandles(
  provider: AssetProvider,
  symbol: string,
  range: RangeKey
) {
  const [data, setData] = useState<Candle[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    // Clear on symbol/range change so a previous symbol's candles can never
    // paint under the new chart (the old range-switch ghost bug). Cache
    // fills back in below if the network is slow.
    setData(null);
    const cacheKey = `c:${symbol}:${range}`;
    const hit = candleCache.get<Candle[]>(cacheKey);
    // Serve cache instantly AND still refresh.
    if (hit && hit.length > 0) {
      setData(hit);
      setError(null);
    }
    provider
      .candles(symbol, range)
      .then((d) => {
        if (!alive) return;
        if (d.length > 0) {
          candleCache.set(cacheKey, d);
          setData(d);
          setError(null);
        } else if (!hit?.length) {
          setData([]);
        }
      })
      .catch((e: unknown) => {
        if (!alive) return;
        // Keep stale candles visible; surface the error as a banner via
        // the error field (chart shows retry instead of blanking).
        if (!hit?.length) setData(null);
        setError(e instanceof Error ? e.message : "chart failed");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [provider, symbol, range, nonce]);

  return { data, loading, error, retry: () => setNonce((n) => n + 1) };
}

/** Debounced symbol search for the search box. */
export function useSearch(provider: AssetProvider, query: string) {
  const [results, setResults] = useState<
    import("./types").SearchResult[]
  >([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (query.trim().length < 1) {
      setResults([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      provider
        .search(query)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(t);
  }, [provider, query]);

  return { results, loading };
}
