import { useEffect, useMemo } from "react";
import { PageHeader } from "./dashboard";
import { useGame } from "@/game/store";
import { equityCurve, portfolioValue, realizedTotal } from "@/game/engine";
import { HoldingsTable } from "@/components/holdings-table";
import { EquityCurve } from "@/components/equity-curve";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtPct, fmtUSD } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function PortfolioPage({ dark }: { dark: boolean }) {
  const { cash, holdings, quotes, trades, createdAt } = useGame();

  useEffect(() => {
    document.title = "portfolio - faketrades";
  }, []);

  const priceMap = useMemo(
    () => new Map([...quotes.values()].map((q) => [q.symbol, q.price] as const)),
    [quotes]
  );
  const { equity, positionsValue } = portfolioValue(
    { version: 1, cash, holdings, orders: [], trades, watchlist: [], createdAt },
    priceMap
  );
  const realized = realizedTotal({ version: 1, cash, holdings, orders: [], trades, watchlist: [], createdAt });
  const totalPnl = equity - 5000;
  const totalPct = (totalPnl / 5000) * 100;
  const curve = useMemo(
    () =>
      equityCurve(
        { version: 1, cash, holdings, orders: [], trades, watchlist: [], createdAt },
        equity
      ),
    [cash, holdings, trades, createdAt, equity]
  );

  const alloc = useMemo(() => {
    if (positionsValue <= 0) return [];
    const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
    return holdings
      .map((h, i) => {
        const px = priceMap.get(h.symbol) ?? 0;
        const v = px * h.qty;
        return { symbol: h.symbol, value: v, pct: (v / positionsValue) * 100, color: colors[i % colors.length] };
      })
      .sort((a, b) => b.value - a.value);
  }, [holdings, priceMap, positionsValue]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <PageHeader title="Portfolio" sub="Your total accumulated fake assets." />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4" data-numeric>
        <Kpi label="Equity" value={fmtUSD(equity)} />
        <Kpi label="Cash" value={fmtUSD(cash)} />
        <Kpi
          label="Total P&L"
          value={`${fmtUSD(totalPnl, { sign: true })} (${fmtPct(totalPct, { sign: true })})`}
          tone={totalPnl >= 0 ? "up" : "down"}
        />
        <Kpi
          label="Realized P&L"
          value={fmtUSD(realized, { sign: true })}
          tone={realized >= 0 ? "up" : "down"}
        />
      </div>

      {/* Bento row: Performance spans Equity+Cash+Total P&L, Allocation
          matches Realized P&L exactly. Edges align. */}
      <div className="grid items-stretch gap-4 lg:grid-cols-4">
        <Card className="flex min-w-0 flex-col lg:col-span-3">
          <CardHeader>
            <CardTitle>Performance</CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col justify-center">
            <EquityCurve points={curve} dark={dark} />
          </CardContent>
        </Card>
        <Card className="flex min-w-0 flex-col">
          <CardHeader>
            <CardTitle>Allocation</CardTitle>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col justify-center space-y-2">
            {alloc.length === 0 && (
              <p className="text-xs text-muted-foreground">No positions — allocation appears after your first buy.</p>
            )}
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
              {alloc.map((a) => (
                <div key={a.symbol} style={{ width: `${a.pct}%`, background: a.color }} title={`${a.symbol} ${a.pct.toFixed(1)}%`} />
              ))}
            </div>
            {alloc.map((a) => (
              <div key={a.symbol} className="flex items-center gap-2 text-sm" data-numeric>
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: a.color }} />
                <span className="font-semibold">{a.symbol}</span>
                <span className="ml-auto tabular-nums">{a.pct.toFixed(1)}%</span>
                <span className="w-20 text-right text-muted-foreground tabular-nums">{fmtUSD(a.value)}</span>
              </div>
            ))}
            {cash > 0 && (
              <div className="flex items-center gap-2 border-t pt-2 text-sm" data-numeric>
                <span className="h-2.5 w-2.5 rounded-sm bg-muted-foreground/40" />
                <span className="font-semibold">Cash</span>
                <span className="ml-auto tabular-nums">{((cash / equity) * 100).toFixed(1)}%</span>
                <span className="w-20 text-right text-muted-foreground tabular-nums">{fmtUSD(cash)}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Positions spans the full row width like the KPI grid above. */}
      <div>
        <h2 className="mb-2 text-sm font-semibold">Positions</h2>
        <HoldingsTable holdings={holdings} quotes={quotes} />
      </div>
    </div>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className={cn("text-lg font-bold tabular-nums", tone === "up" && "text-up", tone === "down" && "text-down")}>
          {value}
        </div>
      </CardContent>
    </Card>
  );
}
