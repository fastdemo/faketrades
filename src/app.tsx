import { useEffect, useMemo } from "react";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { YahooProvider } from "./providers/yahoo";
import { useQuotes } from "./providers/hooks";
import { useGame } from "./game/store";
import { Header } from "./components/header";
import { TooltipProvider } from "./components/ui/tooltip";
import { useTheme } from "./components/theme";
import Dashboard from "./pages/dashboard";
import SymbolPage from "./pages/symbol";
import PortfolioPage from "./pages/portfolio";
import OrdersPage from "./pages/orders";
import HistoryPage from "./pages/history";

const provider = new YahooProvider();
// HashRouter: zero-config on GitHub Pages (no 404s on refresh/deep links).
const MARKET_SYMBOLS = ["SPY", "QQQ", "DIA", "AAPL", "NVDA", "TSLA", "MSFT", "AMZN", "META", "GOOGL", "AMD", "NFLX"];

function DataPump() {
  const { watchlist, holdings, setQuotes } = useGame();
  const symbols = useMemo(() => {
    const s = new Set<string>([...MARKET_SYMBOLS, ...watchlist, ...holdings.map((h) => h.symbol)]);
    return [...s];
  }, [watchlist, holdings]);
  const { quotes } = useQuotes(provider, symbols, { intervalMs: 15_000 });

  useEffect(() => {
    if (quotes.size) setQuotes([...quotes.values()]);
  }, [quotes, setQuotes]);
  return null;
}

export default function App() {
  const { dark, setDark } = useTheme();
  return (
    <HashRouter>
      <TooltipProvider>
        <DataPump />
        <div className="min-h-screen">
          <Header dark={dark} onToggleTheme={() => setDark(!dark)} />
          <main>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/s/:symbol" element={<SymbolPage dark={dark} />} />
              <Route path="/portfolio" element={<PortfolioPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/history" element={<HistoryPage />} />
            </Routes>
          </main>
          <footer className="mx-auto max-w-[1400px] px-4 py-8 text-center text-[11px] text-muted-foreground">
            faketrades is a paper-trading game with fake money and delayed market data. Not investment advice.
          </footer>
        </div>
        <Toaster richColors position="bottom-right" theme={dark ? "dark" : "light"} />
      </TooltipProvider>
    </HashRouter>
  );
}
