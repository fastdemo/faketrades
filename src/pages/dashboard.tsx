import { Link } from "react-router-dom";
import { useGame } from "@/game/store";
import { Watchlist } from "@/components/watchlist";
import { HoldingsTable } from "@/components/holdings-table";
import { OrdersTable } from "@/components/orders-table";
import { PriceChange } from "@/components/price";
import { SearchBox } from "@/components/search-box";
import { Card, CardContent } from "@/components/ui/card";
import { fmtUSD } from "@/lib/utils";

const MARKET_OVERVIEW = ["SPY", "QQQ", "DIA", "AAPL", "NVDA", "TSLA", "MSFT", "AMZN"];

export default function Dashboard() {
  const { watchlist, toggleWatch, quotes, holdings } = useGame();

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Market</h1>
          <p className="text-xs text-muted-foreground">
            Real delayed quotes · $5,000 fake money · long-only, whole shares
          </p>
        </div>
        <div className="sm:ml-auto sm:w-72">
          <SearchBox watchlist={new Set(watchlist)} onToggleWatch={toggleWatch} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <CardContent className="grid grid-cols-2 gap-2 pt-4 sm:grid-cols-4" data-numeric>
              {MARKET_OVERVIEW.map((s) => {
                const q = quotes.get(s);
                return (
                  <Link
                    key={s}
                    to={`/s/${s}`}
                    className="rounded-lg border p-3 hover:bg-accent"
                  >
                    <div className="text-xs font-semibold">{s}</div>
                    {q ? (
                      <>
                        <div className="text-base font-bold tabular-nums">{fmtUSD(q.price)}</div>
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

          <div>
            <h2 className="mb-2 text-sm font-semibold">Your positions</h2>
            <HoldingsTable holdings={holdings} quotes={quotes} compact />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Pending orders</h2>
              <Link to="/orders" className="text-xs text-primary hover:underline">View all</Link>
            </div>
            <OrdersTable limit={5} />
          </div>
        </div>

        <div>
          <Watchlist symbols={watchlist} quotes={quotes} onToggle={toggleWatch} />
        </div>
      </div>
    </div>
  );
}
