import { useEffect, useRef } from "react";
import {
  createChart,
  CandlestickSeries,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
  ColorType,
} from "lightweight-charts";
import type { Candle } from "@/providers/types";
import { Skeleton } from "./ui/skeleton";

const RANGE_LABEL: Record<string, string> = {
  "1D": "5-minute bars, today",
  "5D": "15-minute bars, 5 days",
  "1M": "daily bars, 1 month",
  "6M": "daily bars, 6 months",
  "1Y": "weekly bars, 1 year",
  "5Y": "weekly bars, 5 years",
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
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const chart = createChart(ref.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: dark ? "#a1a1aa" : "#52525b",
        fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" },
        horzLines: { color: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false, timeVisible: range === "1D" || range === "5D" },
      crosshair: {
        vertLine: { labelBackgroundColor: dark ? "#3f3f46" : "#71717a" },
        horzLine: { labelBackgroundColor: dark ? "#3f3f46" : "#71717a" },
      },
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: dark ? "#34d399" : "#16a34a",
      downColor: dark ? "#f87171" : "#dc2626",
      wickUpColor: dark ? "#34d399" : "#16a34a",
      wickDownColor: dark ? "#f87171" : "#dc2626",
      borderVisible: false,
    });
    chartRef.current = chart;
    seriesRef.current = series;
    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [dark, range]);

  useEffect(() => {
    if (seriesRef.current && candles && candles.length) {
      seriesRef.current.setData(
        candles.map((c) => ({ ...c, time: c.time as UTCTimestamp }))
      );
      chartRef.current?.timeScale().fitContent();
    }
  }, [candles]);

  if (loading)
    return (
      <div className="space-y-2">
        <Skeleton className="h-[320px] w-full" />
      </div>
    );
  if (!candles || candles.length === 0)
    return (
      <div className="flex h-[320px] items-center justify-center rounded-lg border text-sm text-muted-foreground">
        No chart data — the data proxy may be rate-limited. Try again shortly.
      </div>
    );
  return (
    <div>
      <div ref={ref} className="h-[320px] w-full sm:h-[400px]" />
      <p className="mt-1 text-[11px] text-muted-foreground">
        {RANGE_LABEL[range] ?? ""} · delayed data
      </p>
    </div>
  );
}
