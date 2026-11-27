import { Link, NavLink } from "react-router-dom";
import { CandlestickChart, RotateCcw } from "lucide-react";
import { Button } from "./ui/button";
import { ThemeToggle } from "./theme";
import { SearchBox } from "./search-box";
import { portfolioValue, realizedTotal } from "@/game/engine";
import { useGame } from "@/game/store";
import { fmtPct, fmtUSD } from "@/lib/utils";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/", label: "Trade" },
  { to: "/portfolio", label: "Portfolio" },
  { to: "/orders", label: "Orders" },
  { to: "/history", label: "History" },
];

export function Header({
  dark,
  onToggleTheme,
}: {
  dark: boolean;
  onToggleTheme: () => void;
}) {
  const { cash, holdings, quotes, trades, watchlist, toggleWatch, reset } =
    useGame();
  const priceMap = new Map([...quotes.values()].map((q) => [q.symbol, q.price]));
  const { equity, positionsValue } = portfolioValue(
    { version: 1, cash, holdings, orders: [], trades, watchlist, createdAt: 0 },
    priceMap
  );
  const dayPnl = [...quotes.values()].reduce((acc, q) => {
    const h = holdings.find((x) => x.symbol === q.symbol);
    return acc + (h ? (q.price - q.prevClose) * h.qty : 0);
  }, 0);
  const dayBase = equity - dayPnl;
  const dayPct = dayBase ? (dayPnl / dayBase) * 100 : 0;
  const totalPnl = equity - 5000 + 0; // vs starting cash, prices may be missing
  const realized = realizedTotal({ version: 1, cash, holdings, orders: [], trades, watchlist, createdAt: 0 });

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <CandlestickChart className="h-4 w-4" />
          </span>
          <span className="hidden sm:inline">faketrades</span>
        </Link>

        <nav className="ml-2 hidden items-center gap-1 md:flex">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === "/"}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  isActive && "bg-accent text-accent-foreground"
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-5 lg:flex" data-numeric>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Equity</div>
            <div className="text-sm font-semibold tabular-nums">{fmtUSD(equity)}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Day P&amp;L</div>
            <div className={cn("text-sm font-semibold tabular-nums", dayPnl >= 0 ? "text-up" : "text-down")}>
              {fmtUSD(dayPnl, { sign: true })} ({fmtPct(dayPct, { sign: true })})
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Buying power</div>
            <div className="text-sm font-semibold tabular-nums">{fmtUSD(cash)}</div>
          </div>
          <div className="hidden text-right xl:block">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Realized</div>
            <div className={cn("text-sm font-semibold tabular-nums", realized >= 0 ? "text-up" : "text-down")}>
              {fmtUSD(realized, { sign: true })}
            </div>
          </div>
          <div className="hidden text-right xl:block">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Positions</div>
            <div className="text-sm font-semibold tabular-nums">{fmtUSD(positionsValue)}</div>
          </div>
          <div className="hidden text-right xl:block">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Total</div>
            <div className={cn("text-sm font-semibold tabular-nums", totalPnl >= 0 ? "text-up" : "text-down")}>
              {fmtUSD(totalPnl, { sign: true })}
            </div>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1 lg:ml-0">
          <SearchBox
            onToggleWatch={toggleWatch}
            watchlist={new Set(watchlist)}
            compact
          />
          <ThemeToggle dark={dark} onToggle={onToggleTheme} />
          <Button
            variant="ghost"
            size="icon"
            title="Reset game to $5,000"
            onClick={() => {
              if (window.confirm("Reset game? Cash goes back to $5,000 and all positions clear.")) reset();
            }}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {/* mobile equity strip */}
      <div className="flex items-center gap-4 overflow-x-auto border-t px-4 py-1.5 text-xs lg:hidden" data-numeric>
        <span className="whitespace-nowrap text-muted-foreground">Equity <b className="text-foreground">{fmtUSD(equity)}</b></span>
        <span className="whitespace-nowrap text-muted-foreground">Day <b className={dayPnl >= 0 ? "text-up" : "text-down"}>{fmtUSD(dayPnl, { sign: true })}</b></span>
        <span className="whitespace-nowrap text-muted-foreground">Cash <b className="text-foreground">{fmtUSD(cash)}</b></span>
        <nav className="ml-auto flex items-center gap-1 md:hidden">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === "/"}
              className={({ isActive }) =>
                cn("rounded px-2 py-1 font-medium", isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground")
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
