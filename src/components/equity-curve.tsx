import { useEffect, useRef } from "react";
import {
  createChart,
  AreaSeries,
  ColorType,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";

type AreaApi = ISeriesApi<"Area">;

function chartOptions(dark: boolean) {
  return {
    layout: {
      background: { type: ColorType.Solid as const, color: "transparent" },
      textColor: dark ? "#a1a1aa" : "#52525b",
      fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
      fontSize: 11,
      attributionLogo: false,
    },
    grid: {
      vertLines: { color: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" },
      horzLines: { color: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" },
    },
    rightPriceScale: { borderVisible: false },
    timeScale: { borderVisible: false },
  };
}

function lineColorFor(points: { value: number }[], dark: boolean) {
  const up = points.length > 1 && points[points.length - 1].value >= points[0].value;
  return up ? (dark ? "#34d399" : "#16a34a") : dark ? "#f87171" : "#dc2626";
}

/** Portfolio equity curve, rebuilt from the trade ledger + starting cash. */
export function EquityCurve({
  points,
  dark,
}: {
  points: { time: number; value: number }[];
  dark: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<AreaApi | null>(null);

  // Create once; host is always mounted so the chart can't be orphaned.
  useEffect(() => {
    let cancelled = false;
    let t: ReturnType<typeof setTimeout> | null = null;
    const start = () => {
      if (cancelled) return;
      const host = ref.current;
      if (!host || host.clientWidth === 0) {
        t = setTimeout(start, 50);
        return;
      }
      const chart = createChart(host, { autoSize: true, ...chartOptions(false) });
      chartRef.current = chart;
      seriesRef.current = chart.addSeries(AreaSeries, { lineWidth: 2 });
    };
    start();
    return () => {
      cancelled = true;
      if (t) clearTimeout(t);
      chartRef.current?.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  // Recolor + repaint on data or theme change.
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return;
    chart.applyOptions(chartOptions(dark));
    const pts = [...points].sort((a, b) => a.time - b.time);
    const seen = new Set<number>();
    const clean = pts.filter((p) => {
      if (!Number.isFinite(p.time) || !Number.isFinite(p.value) || seen.has(p.time)) return false;
      seen.add(p.time);
      return true;
    });
    if (clean.length === 0) {
      try {
        series.setData([]);
      } catch {
        /* ignore */
      }
      return;
    }
    const line = lineColorFor(clean, dark);
    series.applyOptions({ lineColor: line, topColor: line + "55", bottomColor: line + "00" });
    try {
      series.setData(clean.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
      chart.timeScale().fitContent();
    } catch {
      /* transient */
    }
  }, [points, dark]);

  if (points.length < 2) {
    return (
      <div>
        <div ref={ref} className="h-[200px] w-full" />
        <p className="py-2 text-center text-xs text-muted-foreground">
          Your equity curve appears after your first trade.
        </p>
      </div>
    );
  }
  return <div ref={ref} className="h-[200px] w-full" />;
}
