import { useEffect, useMemo } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { dataProvider } from "./providers/instance";
import { useQuotes } from "./providers/hooks";
import { useGame } from "./game/store";
import { Header } from "./components/header";
import { SearchProvider } from "./components/command-palette";
import { TooltipProvider } from "./components/ui/tooltip";
import { useTheme, useChartStyle } from "./components/theme";
import Dashboard from "./pages/dashboard";
import SymbolPage from "./pages/symbol";
import PortfolioPage from "./pages/portfolio";
import OrdersPage from "./pages/orders";
import HistoryPage from "./pages/history";
import SettingsPage from "./pages/settings";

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
  const { dark } = useTheme();
  const { style } = useChartStyle();
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, "") || "/"}>
      <TooltipProvider>
        <DataPump />
        <div className="flex min-h-screen flex-col">
          <SearchProvider>
            <Header />
            <main className="flex-1 pb-16">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/s/:symbol" element={<SymbolPage dark={dark} chartStyle={style} />} />
                <Route path="/portfolio" element={<PortfolioPage dark={dark} />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Routes>
            </main>
          </SearchProvider>
          <footer className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 py-2 text-center text-[11px] text-muted-foreground backdrop-blur">
            Fake money on the real stock market. Not investment advice.
          </footer>
        </div>
        <Toaster richColors position="bottom-right" theme={dark ? "dark" : "light"} />
      </TooltipProvider>
    </BrowserRouter>
  );
}
