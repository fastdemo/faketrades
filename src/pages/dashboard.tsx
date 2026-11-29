import { useEffect, useId, useMemo } from "react";
import { Link } from "react-router-dom";
import { dataProvider } from "@/providers/instance";
import { useCandles } from "@/providers/hooks";
import { useTheme, useChartStyle } from "@/components/theme";
import { useGame } from "@/game/store";
import { Watchlist } from "@/components/watchlist";
import { HoldingsTable } from "@/components/holdings-table";
import { OrdersTable } from "@/components/orders-table";
import { PriceChange } from "@/components/price";
import { Card, CardContent } from "@/components/ui/card";
import { fmtUSD } from "@/lib/utils";

const MARKET_OVERVIEW = ["SPY", "QQQ", "DIA", "AAPL", "NVDA", "TSLA", "MSFT", "AMZN"];

/** Bento tile: fixed header + inner scroll so the grid never stretches. */
function Tile({
  title,
  action,
  maxRows,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  maxRows?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-lg border bg-card text-card-foreground">
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      <div
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-4"
        style={maxRows ? { maxHeight: `calc(${maxRows} * 44px + 8px)` } : undefined}
      >
        {children}
      </div>
    </div>
  );
}

/** Shared page header: identical title size, subtitle size, and gap
    on every tab (trade, portfolio, orders, history, settings, symbol). */
export function PageHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      {sub ? (
        <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
      ) : (
        <div className="mt-0.5 h-4" aria-hidden />
      )}
    </div>
  );
}

/** Lightweight inline sparkline (SVG, no chart lib). Renders the same
    1M daily closes as the big chart, in line or candle form. */
export function Sparkline({
  symbol,
  width = 120,
  height = 36,
}: {
  symbol: string;
  width?: number;
  height?: number;
}) {
  const { data } = useCandles(dataProvider, symbol, "1M");
  const { style } = useChartStyle();
  const { dark } = useTheme();
  const id = useId();

  const pts = useMemo(() => {
    if (!data || data.length < 2) return null;
    const closes = data.map((c) => c.close).filter(Number.isFinite);
    if (closes.length < 2) return null;
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const span = max - min || 1;
    const stepX = width / (closes.length - 1);
    return closes.map((v, i) => ({
      x: i * stepX,
      y: height - 3 - ((v - min) / span) * (height - 6),
      v,
    }));
  }, [data, width, height]);

  if (!pts) return <div style={{ width, height }} className="animate-pulse rounded bg-muted" />;

  const up = pts[pts.length - 1].v >= pts[0].v;
  const stroke = up ? (dark ? "#34d399" : "#16a34a") : dark ? "#f87171" : "#dc2626";
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  if (style === "candles") {
    // mini candles from the same 1M dataset (downsampled to fit width)
    const raw = (data ?? []).filter((c) => [c.open, c.high, c.low, c.close].every(Number.isFinite));
    const maxBars = Math.max(8, Math.floor(width / 6));
    const stride = Math.max(1, Math.floor(raw.length / maxBars));
    const bars = raw.filter((_, i) => i % stride === 0).slice(-maxBars);
    const lo = Math.min(...bars.map((b) => b.low));
    const hi = Math.max(...bars.map((b) => b.high));
    const span = hi - lo || 1;
    const y = (v: number) => height - 2 - ((v - lo) / span) * (height - 4);
    const bw = Math.max(2, Math.min(5, width / bars.length - 2));
    return (
      <svg width={width} height={height} className="block" aria-hidden>
        {bars.map((b, i) => {
          const cx = (i + 0.5) * (width / bars.length);
          const col = b.close >= b.open ? (dark ? "#34d399" : "#16a34a") : dark ? "#f87171" : "#dc2626";
          return (
            <g key={i} stroke={col} strokeWidth={1}>
              <line x1={cx} y1={y(b.high)} x2={cx} y2={y(b.low)} />
              <rect
                x={cx - bw / 2}
                y={y(Math.max(b.open, b.close))}
                width={bw}
                height={Math.max(1, Math.abs(y(b.open) - y(b.close)))}
                fill={col}
                stroke="none"
              />
            </g>
          );
        })}
      </svg>
    );
  }

  return (
    <svg width={width} height={height} className="block" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${width},${height} L0,${height} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function Dashboard() {
  const { watchlist, toggleWatch, quotes, holdings } = useGame();

  useEffect(() => {
    document.title = "trade - faketrades";
  }, []);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <PageHeader
        title="Market"
        sub="Quotes from Wall Street."
      />

      {/* Bento grid: market tiles full-bleed, then positions + pending as
          two separate full-width rows (each max 5 entries, then scroll),
          with the watchlist stretching the full height on the right. */}
      <div className="grid items-stretch gap-4 lg:grid-cols-3">
        <div className="grid min-w-0 content-start gap-4 lg:col-span-2">
          <Card className="min-w-0">
            <CardContent className="grid grid-cols-2 gap-2 pt-4 sm:grid-cols-4" data-numeric>
              {MARKET_OVERVIEW.map((s) => {
                const q = quotes.get(s);
                return (
                  <Link
                    key={s}
                    to={`/s/${s}`}
                    className="min-w-0 rounded-lg border p-3 hover:bg-accent"
                  >
                    <div className="text-xs font-semibold">{s}</div>
                    {q ? (
                      <div data-numeric>
                        <div className="truncate text-base font-bold tabular-nums">{fmtUSD(q.price)}</div>
                        <PriceChange change={q.change} changePct={q.changePct} className="text-xs" />
                        <div className="mt-1.5">
                          <Sparkline symbol={s} />
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-muted-foreground">loading…</div>
                    )}
                  </Link>
                );
              })}
            </CardContent>
          </Card>

          <Tile title="Your positions" maxRows={5}>
            <HoldingsTable holdings={holdings} quotes={quotes} compact bare />
          </Tile>

          <Tile
            title="Pending orders"
            maxRows={5}
            action={<Link to="/orders" className="text-xs text-primary hover:underline">View all</Link>}
          >
            <OrdersTable limit={5} bare />
          </Tile>
        </div>

        <Tile title="Watchlist">
          <Watchlist symbols={watchlist} quotes={quotes} onToggle={toggleWatch} bare />
        </Tile>
      </div>
    </div>
  );
}
