import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { dataProvider } from "@/providers/instance";
import { useCandles, useQuotes } from "@/providers/hooks";
import { useGame } from "@/game/store";
import { StockChart } from "@/components/stock-chart";
import { OrderTicket } from "@/components/order-ticket";
import { PriceChange } from "@/components/price";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fmtCompact, fmtNum, fmtUSD } from "@/lib/utils";
import type { RangeKey } from "@/providers/types";

const RANGES: RangeKey[] = ["1D", "5D", "1M", "6M", "1Y", "5Y"];

export default function SymbolPage({ dark }: { dark: boolean }) {
  const { symbol = "" } = useParams();
  const sym = symbol.toUpperCase();
  const [range, setRange] = useState<RangeKey>("1M");
  const { quotes, holdings } = useGame();
  // Always subscribe to this symbol — search landings have no cached quote yet.
  const { quotes: live } = useQuotes(dataProvider, [sym], { intervalMs: 15_000 });
  const { setQuotes } = useGame();
  useEffect(() => {
    if (live.size) setQuotes([...live.values()]);
  }, [live, setQuotes]);
  const { data, loading, error } = useCandles(dataProvider, sym, range);
  const quote = quotes.get(sym) ?? live.get(sym);
  const holding = useMemo(
    () => holdings.find((h) => h.symbol === sym),
    [holdings, sym]
  );

  useEffect(() => {
    document.title = `${sym} — faketrades`;
  }, [sym]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to market
      </Link>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <div>
            {quote ? (
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="text-2xl font-bold tracking-tight">{quote.symbol}</h1>
                <span className="text-sm text-muted-foreground">{quote.name}</span>
                <span className="text-xs text-muted-foreground">· {quote.exchange ?? quote.kind} · {quote.delayed ? "delayed" : "live"}</span>
                <div className="flex w-full items-baseline gap-3" data-numeric>
                  <span className="text-3xl font-bold tabular-nums">{fmtUSD(quote.price)}</span>
                  <PriceChange change={quote.change} changePct={quote.changePct} className="text-base font-medium" />
                </div>
                {holding && (
                  <p className="text-xs text-muted-foreground" data-numeric>
                    You own <b className="text-foreground">{holding.qty}</b> @ {fmtUSD(holding.avgCost)} avg
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Skeleton className="h-8 w-64" />
                <Skeleton className="h-10 w-48" />
              </div>
            )}
          </div>

          <Card>
            <CardContent className="pt-4">
              <Tabs value={range} onValueChange={(v) => setRange(v as RangeKey)} className="mb-2">
                <TabsList>
                  {RANGES.map((r) => (
                    <TabsTrigger key={r} value={r} className="px-2.5 text-xs">{r}</TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              {error ? (
                <div className="flex h-[320px] items-center justify-center rounded-lg border text-sm text-muted-foreground">
                  Chart unavailable: {error}
                </div>
              ) : (
                <StockChart candles={data} loading={loading} range={range} dark={dark} />
              )}
            </CardContent>
          </Card>

          {quote && (
            <Card>
              <CardContent className="grid grid-cols-2 gap-x-6 gap-y-2 py-4 text-sm sm:grid-cols-4" data-numeric>
                <Stat label="Open" value={fmtUSD(quote.dayOpen)} />
                <Stat label="Prev close" value={fmtUSD(quote.prevClose)} />
                <Stat label="Day high" value={fmtUSD(quote.dayHigh)} />
                <Stat label="Day low" value={fmtUSD(quote.dayLow)} />
                <Stat label="Volume" value={quote.volume != null ? fmtNum(quote.volume) : "—"} />
                <Stat label="Mkt cap" value={quote.marketCap ? fmtCompact(quote.marketCap) : "—"} />
                <Stat label="Currency" value={quote.currency} />
                <Stat label="Exchange" value={quote.exchange ?? "—"} />
              </CardContent>
            </Card>
          )}
        </div>

        <div>{quote ? <OrderTicket quote={quote} /> : <Skeleton className="h-[380px] w-full" />}</div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="font-semibold tabular-nums">{value}</div>
    </div>
  );
}
