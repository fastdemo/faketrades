import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  ColorType,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "@/providers/types";
import { Skeleton } from "./ui/skeleton";

const RANGE_LABEL: Record<string, string> = {
  "1D": "5-minute bars · today",
  "5D": "15-minute bars · 5 days",
  "1M": "daily bars · 1 month",
  "6M": "daily bars · 6 months",
  "1Y": "weekly bars · 1 year",
  "5Y": "weekly bars · 5 years",
};

export function StockChart({
  candles,
  loading,
  range,
  dark,
}: {
  candles: Candle[] | null;
  loading: boolean;
  range: string;
  dark: boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const candlesRef = useRef<Candle[] | null>(candles);
  candlesRef.current = candles;
  const darkRef = useRef(dark);
  darkRef.current = dark;
  const rangeRef = useRef(range);
  rangeRef.current = range;

  useEffect(() => {
    let cancelled = false;
    let chart: ReturnType<typeof createChart> | null = null;
    let ro: ResizeObserver | null = null;
    let t: ReturnType<typeof setTimeout> | null = null;

    // Wait for the host div to actually be in the DOM. With conditional
    // rendering (skeleton → chart), the ref is null on the first pass.
    const start = () => {
      if (cancelled) return;
      const host = hostRef.current;
      if (!host || host.clientWidth === 0) {
        t = setTimeout(start, 50);
        return;
      }

      const isDark = () => darkRef.current;
      chart = createChart(host, {
        autoSize: true,
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: isDark() ? "#a1a1aa" : "#52525b",
          fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
          fontSize: 11,
        },
        grid: {
          vertLines: { color: isDark() ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" },
          horzLines: { color: isDark() ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" },
        },
        rightPriceScale: { borderVisible: false },
        timeScale: { borderVisible: false, timeVisible: true, secondsVisible: false },
        crosshair: {
          vertLine: { labelBackgroundColor: isDark() ? "#3f3f46" : "#71717a" },
          horzLine: { labelBackgroundColor: isDark() ? "#3f3f46" : "#71717a" },
        },
      });

      const darkNow = isDark();
      const series = chart.addSeries(CandlestickSeries, {
        upColor: darkNow ? "#34d399" : "#16a34a",
        downColor: darkNow ? "#f87171" : "#dc2626",
        wickUpColor: darkNow ? "#34d399" : "#16a34a",
        wickDownColor: darkNow ? "#f87171" : "#dc2626",
        borderVisible: false,
      });

      const paint = () => {
        if (cancelled) return;
        const data = candlesRef.current;
        if (!data || data.length === 0) {
          // candles arrive after mount — keep retrying, don't give up
          t = setTimeout(paint, 250);
          return;
        }
        const sorted = [...data].sort((a, b) => a.time - b.time);
        // de-dupe + drop bad bars — the #1 lightweight-charts crash source
        const seen = new Set<number>();
        const clean = [];
        for (const c of sorted) {
          if (!Number.isFinite(c.time) || seen.has(c.time)) continue;
          const { open, high, low, close } = c;
          if (![open, high, low, close].every(Number.isFinite)) continue;
          if (high < Math.max(open, close) || low > Math.min(open, close)) continue;
          seen.add(c.time);
          clean.push({ time: c.time as UTCTimestamp, open, high, low, close });
        }
        if (clean.length === 0 || !chart) return;
        try {
          series.setData(clean);
          (chart as ReturnType<typeof createChart>).timeScale().fitContent();
        } catch {
          t = setTimeout(paint, 250);
        }
      };

      paint();
      ro =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(() => {
              try {
                chart?.timeScale().fitContent();
              } catch {
                /* ignore */
              }
            })
          : null;
      ro?.observe(host);
    };

    start();

    return () => {
      cancelled = true;
      if (t) clearTimeout(t);
      ro?.disconnect();
      chart?.remove();
    };
    // Mount ONCE. Re-mounting per candle/theme/range change was the flake:
    // each re-create raced setData and sometimes painted an empty chart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading)
    return (
      <div className="space-y-2">
        <Skeleton className="h-[320px] w-full" />
      </div>
    );
  if (!candles || candles.length === 0)
    return (
      <div className="flex h-[320px] items-center justify-center rounded-lg border text-center text-sm text-muted-foreground">
        <p>
          Chart is retrying — the free data relays are busy.
          <br />
          Quotes and trading below still work.
        </p>
      </div>
    );
  return (
    <div>
      <div ref={hostRef} className="h-[320px] w-full sm:h-[400px]" />
      <p className="mt-1 text-[11px] text-muted-foreground">
        {RANGE_LABEL[range] ?? ""} · delayed data
      </p>
    </div>
  );
}
