import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, Search, Settings, X } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { useCommandPalette } from "./command-palette";
import { portfolioValue, realizedTotal } from "@/game/engine";
import { useGame } from "@/game/store";
import { fmtUSD } from "@/lib/utils";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/", label: "Trade" },
  { to: "/portfolio", label: "Portfolio" },
  { to: "/orders", label: "Orders" },
  { to: "/history", label: "History" },
];

export function Header() {
  const { cash, holdings, quotes, trades, watchlist } = useGame();
  const { open } = useCommandPalette();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const priceMap = new Map([...quotes.values()].map((q) => [q.symbol, q.price]));
  const { equity, positionsValue } = portfolioValue(
    { version: 1, cash, holdings, orders: [], trades, watchlist, createdAt: 0 },
    priceMap
  );
  const dayPnl = [...quotes.values()].reduce((acc, q) => {
    const h = holdings.find((x) => x.symbol === q.symbol);
    return acc + (h ? (q.price - q.prevClose) * h.qty : 0);
  }, 0);
  const totalPnl = equity - 5000;
  const realized = realizedTotal({ version: 1, cash, holdings, orders: [], trades, watchlist, createdAt: 0 });

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
          <svg viewBox="0 0 32 32" className="h-8 w-8 rounded-lg" aria-hidden>
            <rect width="32" height="32" rx="7" fill="#0a84ff" />
            <path d="M7 20l5-6 4 3 4-7 5 5" stroke="white" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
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

        <div className="ml-auto hidden items-center gap-5 md:flex" data-numeric>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Equity</div>
            <div className="text-sm font-semibold tabular-nums">{fmtUSD(equity)}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Day</div>
            <div className={cn("text-sm font-semibold tabular-nums", dayPnl >= 0 ? "text-up" : "text-down")}>
              {fmtUSD(dayPnl, { sign: true })}
            </div>
          </div>
          <div className="hidden text-right sm:block">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Cash</div>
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

        <div className={`flex items-center gap-1 ${"ml-auto md:ml-0"}`}>
          <Button variant="ghost" size="icon" title="Search (⌘K)" onClick={open} aria-label="Search">
            <Search className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" title="Settings" asChild aria-label="Settings">
            <Link to="/settings">
              <Settings className="h-4 w-4" />
            </Link>
          </Button>
          {/* Single navbar: hamburger opens the page links in a dropdown */}
          <div className="relative md:hidden">
            <Button
              variant="ghost"
              size="icon"
              title="Menu"
              aria-label="Menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <nav className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-lg border bg-popover p-1 shadow-lg">
                  {nav.map((n) => (
                    <NavLink
                      key={n.to}
                      to={n.to}
                      end={n.to === "/"}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          "block rounded-md px-3 py-2 text-sm font-medium",
                          isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground"
                        )
                      }
                    >
                      {n.label}
                    </NavLink>
                  ))}
                  <NavLink
                    to="/settings"
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "block rounded-md px-3 py-2 text-sm font-medium",
                        isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground"
                      )
                    }
                  >
                    Settings
                  </NavLink>
                </nav>
              </>
            )}
          </div>
        </div>
      </div>
      {/* second visual row of the SAME navbar: equity strip stays in the
          top bar on small screens, below the main row — one header total */}
      <div className="flex items-center gap-4 overflow-x-auto whitespace-nowrap border-t px-4 py-1.5 text-xs md:hidden" data-numeric key={location.pathname}>
        <span className="text-muted-foreground">Equity <b className="text-foreground">{fmtUSD(equity)}</b></span>
        <span className="text-muted-foreground">Day <b className={dayPnl >= 0 ? "text-up" : "text-down"}>{fmtUSD(dayPnl, { sign: true })}</b></span>
        <span className="text-muted-foreground">Cash <b className="text-foreground">{fmtUSD(cash)}</b></span>
      </div>
    </header>
  );
}
