import { useEffect } from "react";
import { Link } from "react-router-dom";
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
                      <>
                        <div className="truncate text-base font-bold tabular-nums">{fmtUSD(q.price)}</div>
                        <PriceChange change={q.change} changePct={q.changePct} className="text-xs" />
                      </>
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
