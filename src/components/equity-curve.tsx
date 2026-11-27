import { useEffect, useRef } from "react";
import {
  createChart,
  AreaSeries,
  ColorType,
  type UTCTimestamp,
} from "lightweight-charts";

/** Portfolio equity curve, rebuilt from the trade ledger + starting cash. */
export function EquityCurve({
  points,
  dark,
}: {
  points: { time: number; value: number }[];
  dark: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const darkRef = useRef(dark);
  darkRef.current = dark;

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const isDark = () => darkRef.current;
    const chart = createChart(host, {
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
      timeScale: { borderVisible: false },
    });
    const pts0 = pointsRef.current;
    const up = pts0.length > 1 && pts0[pts0.length - 1].value >= pts0[0].value;
    const line = up ? (isDark() ? "#34d399" : "#16a34a") : isDark() ? "#f87171" : "#dc2626";
    const series = chart.addSeries(AreaSeries, {
      lineColor: line,
      topColor: line + "55",
      bottomColor: line + "00",
      lineWidth: 2,
    });
    const paint = () => {
      const pts = [...pointsRef.current].sort((a, b) => a.time - b.time);
      const seen = new Set<number>();
      const clean = pts.filter((p) => {
        if (!Number.isFinite(p.time) || !Number.isFinite(p.value) || seen.has(p.time)) return false;
        seen.add(p.time);
        return true;
      });
      if (!clean.length) return;
      try {
        series.setData(clean.map((p) => ({ time: p.time as UTCTimestamp, value: p.value })));
        chart.timeScale().fitContent();
      } catch {
        /* ignore transient chart errors */
      }
    };
    paint();
    const t = setTimeout(paint, 50);
    return () => {
      clearTimeout(t);
      chart.remove();
    };
    // Mount once; paint via ref. Re-creating per update caused flakes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (points.length < 2)
    return (
      <p className="py-6 text-center text-xs text-muted-foreground">
        Your equity curve appears after your first trade.
      </p>
    );
  return <div ref={ref} className="h-[200px] w-full" />;
}
