import { useEffect, useMemo } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { dataProvider } from "./providers/instance";
import { useQuotes } from "./providers/hooks";
import { useGame } from "./game/store";
import { Header } from "./components/header";
import { DataSourceBadge } from "./components/data-source";
import { TooltipProvider } from "./components/ui/tooltip";
import { useTheme } from "./components/theme";
import Dashboard from "./pages/dashboard";
import SymbolPage from "./pages/symbol";
import PortfolioPage from "./pages/portfolio";
import OrdersPage from "./pages/orders";
import HistoryPage from "./pages/history";

// BrowserRouter + 404.html fallback: clean URLs, no #.
const MARKET_SYMBOLS = ["SPY", "QQQ", "DIA", "AAPL", "NVDA", "TSLA", "MSFT", "AMZN", "META", "GOOGL", "AMD", "NFLX"];

function DataPump() {
  const { watchlist, holdings, setQuotes } = useGame();
  const symbols = useMemo(() => {
    const s = new Set<string>([...MARKET_SYMBOLS, ...watchlist, ...holdings.map((h) => h.symbol)]);
    return [...s];
  }, [watchlist, holdings]);
  const { quotes } = useQuotes(dataProvider, symbols, { intervalMs: 15_000 });

  useEffect(() => {
    if (quotes.size) setQuotes([...quotes.values()]);
  }, [quotes, setQuotes]);
  return null;
}

export default function App() {
  const { dark, setDark } = useTheme();
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
      <TooltipProvider>
        <DataPump />
        <div className="min-h-screen">
          <Header dark={dark} onToggleTheme={() => setDark(!dark)} />
          <DataSourceBadge />
          <main>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/s/:symbol" element={<SymbolPage dark={dark} />} />
              <Route path="/portfolio" element={<PortfolioPage dark={dark} />} />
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
    </BrowserRouter>
  );
}
