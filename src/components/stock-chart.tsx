import { useEffect, useRef } from "react";
import {
  createChart,
  AreaSeries,
  CandlestickSeries,
  ColorType,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from "lightweight-charts";
import type { Candle } from "@/providers/types";
import { Skeleton } from "./ui/skeleton";
import { Button } from "./ui/button";
import type { ChartStyle } from "./theme";

type AreaApi = ISeriesApi<"Area">;
type CandleApi = ISeriesApi<"Candlestick">;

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
    timeScale: {
      borderVisible: false,
      timeVisible: true,
      secondsVisible: false,
      // the clamp: users can pan/zoom freely inside the data, but never
      // into empty space on either side
      lockVisibleTimeRangeOnResize: true,
      rightOffset: 2,
      barSpacing: 9,
      minBarSpacing: 4,
      shiftVisibleRangeOnNewBar: true,
    },
    crosshair: {
      vertLine: { labelBackgroundColor: dark ? "#3f3f46" : "#71717a" },
      horzLine: { labelBackgroundColor: dark ? "#3f3f46" : "#71717a" },
    },
  };
}

function upDown(dark: boolean) {
  return {
    up: dark ? "#34d399" : "#16a34a",
    down: dark ? "#f87171" : "#dc2626",
  };
}

function cleanCandles(data: Candle[]) {
  const sorted = [...data].sort((a, b) => a.time - b.time);
  const seen = new Set<number>();
  const clean: { time: UTCTimestamp; open: number; high: number; low: number; close: number }[] = [];
  for (const c of sorted) {
    if (!Number.isFinite(c.time) || seen.has(c.time)) continue;
    const { open, high, low, close } = c;
    if (![open, high, low, close].every(Number.isFinite)) continue;
    if (high < Math.max(open, close) || low > Math.min(open, close)) continue;
    seen.add(c.time);
    clean.push({ time: c.time as UTCTimestamp, open, high, low, close });
  }
  return clean;
}

function toLine(
  clean: { time: UTCTimestamp; close: number }[]
): { time: UTCTimestamp; value: number }[] {
  return clean.map((c) => ({ time: c.time, value: c.close }));
}

export function StockChart({
  candles,
  loading,
  error,
  onRetry,
  dark,
  style,
}: {
  candles: Candle[] | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  dark: boolean;
  style: ChartStyle;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<AreaApi | CandleApi | null>(null);
  const styleRef = useRef<ChartStyle>(style);
  styleRef.current = style;
  const darkRef = useRef(dark);
  darkRef.current = dark;
  const candlesRef = useRef<Candle[] | null>(candles);
  candlesRef.current = candles;

  // Create once the host is laid out. The host div is ALWAYS rendered
  // (loading/error are overlays), so the chart is never orphaned on a
  // detached node when ranges switch or skeletons flash.
  useEffect(() => {
    let cancelled = false;
    let t: ReturnType<typeof setTimeout> | null = null;
    let ro: ResizeObserver | null = null;

    const start = () => {
      if (cancelled) return;
      const host = hostRef.current;
      if (!host || host.clientWidth === 0) {
        t = setTimeout(start, 50);
        return;
      }
      const chart = createChart(host, {
        autoSize: true,
        ...chartOptions(darkRef.current),
        handleScroll: {
          mouseWheel: true,
          pressedMouseMove: true,
          horzTouchDrag: true,
          vertTouchDrag: false,
        },
        handleScale: {
          mouseWheel: true,
          pinch: true,
          axisPressedMouseMove: { time: true, price: false },
          axisDoubleClickReset: true,
        },
        kineticScroll: { mouse: false, touch: true },
      });
      chartRef.current = chart;
      buildSeries(chart, styleRef.current, darkRef.current);
      // paint whatever data already arrived while we waited
      paint(chart);
      ro =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver(() => {
              try {
                chartRef.current?.timeScale().fitContent();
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
      chartRef.current?.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  const buildSeries = (chart: IChartApi, s: ChartStyle, isDark: boolean) => {
    const { up, down } = upDown(isDark);
    if (s === "line") {
      seriesRef.current = chart.addSeries(AreaSeries, {
        lineColor: up,
        topColor: up + "44",
        bottomColor: up + "00",
        lineWidth: 2,
      });
    } else {
      seriesRef.current = chart.addSeries(CandlestickSeries, {
        upColor: up,
        downColor: down,
        wickUpColor: up,
        wickDownColor: down,
        borderVisible: false,
      });
    }
  };

  const paint = (chart?: IChartApi | null) => {
    const c = chart ?? chartRef.current;
    const series = seriesRef.current;
    if (!c || !series) return;
    const data = candlesRef.current;
    if (!data || data.length === 0) return;
    const clean = cleanCandles(data);
    if (clean.length === 0) return;
    const s = styleRef.current;
    const { up, down } = upDown(darkRef.current);
    try {
      if (s === "line") {
        const last = clean[clean.length - 1].close;
        const first = clean[0].close;
        const col = last >= first ? up : down;
        (series as AreaApi).applyOptions({ lineColor: col, topColor: col + "44", bottomColor: col + "00" });
        (series as AreaApi).setData(toLine(clean));
      } else {
        (series as CandleApi).setData(clean);
      }
      // Initial framing only: fit the data once per dataset. After that the
      // visible range belongs to the user — never call fitContent again, or
      // every repaint would yank the view back and break the clamp.
      const key = `${s}:${clean.length}:${clean[0].time}:${clean[clean.length - 1].time}`;
      if (key !== lastFramedKey.current) {
        lastFramedKey.current = key;
        c.timeScale().fitContent();
      }
    } catch {
      /* transient — next paint retries */
    }
  };

  const lastFramedKey = useRef<string | null>(null);

  // Repaint when new candles arrive. If the style flipped, rebuild the
  // series first — lightweight-charts series are single-type. The frame key
  // resets so the new dataset gets one fitContent, then stays put.
  const prevStyle = useRef<ChartStyle>(style);
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    if (prevStyle.current !== style) {
      prevStyle.current = style;
      lastFramedKey.current = null;
      try {
        if (seriesRef.current) chart.removeSeries(seriesRef.current);
      } catch {
        /* ignore */
      }
      buildSeries(chart, style, dark);
      styleRef.current = style;
    }
    paint(chart);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, style]);

  // Recolor in place on theme toggle — no remount, no data loss.
  useEffect(() => {
    chartRef.current?.applyOptions(chartOptions(dark));
    if (seriesRef.current && styleRef.current === "line") {
      paint(chartRef.current);
    } else if (seriesRef.current && styleRef.current === "candles") {
      const { up, down } = upDown(dark);
      try {
        (seriesRef.current as CandleApi).applyOptions({
          upColor: up,
          downColor: down,
          wickUpColor: up,
          wickDownColor: down,
        });
      } catch {
        /* ignore */
      }
    }
  }, [dark]);

  const hasData = !!candles && candles.length > 0;
  const showFullOverlay = !hasData && (loading || !!error);

  return (
    <div>
      <div className="relative">
        <div ref={hostRef} className="h-[320px] w-full sm:h-[400px]" />
        {hasData && loading && (
          <div className="absolute right-2 top-2 rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
            Updating…
          </div>
        )}
        {showFullOverlay && (
          <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-card">
            {loading ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <div className="px-6 text-center">
                <p className="text-sm text-muted-foreground">
                  {error ? `Chart unavailable: ${error}` : "No chart data for this range."}
                </p>
                {onRetry && (
                  <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
                    Retry
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
