import { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "./dashboard";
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
import type { ChartStyle } from "@/components/theme";

const RANGES: RangeKey[] = ["1D", "5D", "1M", "6M", "1Y", "5Y"];

export default function SymbolPage({ dark, chartStyle }: { dark: boolean; chartStyle: ChartStyle }) {
  const { symbol = "" } = useParams();
  const sym = symbol.toUpperCase();
  const [range, setRange] = useState<RangeKey>("1M");
  const { quotes, holdings } = useGame();
  // Always subscribe to this symbol — direct landings have no cached quote yet.
  const { quotes: live } = useQuotes(dataProvider, [sym], { intervalMs: 15_000 });
  const { setQuotes } = useGame();
  useEffect(() => {
    if (live.size) setQuotes([...live.values()]);
  }, [live, setQuotes]);
  const { data, loading, error, retry } = useCandles(dataProvider, sym, range);
  const quote = quotes.get(sym) ?? live.get(sym);
  const holding = useMemo(
    () => holdings.find((h) => h.symbol === sym),
    [holdings, sym]
  );

  useEffect(() => {
    document.title = `${sym.toLowerCase()} - faketrades`;
  }, [sym]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <PageHeader title={sym} sub={quote ? `${quote.name}` : "Loading quote…"} />

      <Link to="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to market
      </Link>

      <div>
        {quote ? (
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <div className="flex w-full items-baseline gap-3" data-numeric>
              <span className="text-3xl font-bold tabular-nums">{fmtUSD(quote.price)}</span>
              <PriceChange change={quote.change} changePct={quote.changePct} className="text-base font-medium" />
            </div>
            {holding && (
              <p className="w-full text-xs text-muted-foreground" data-numeric>
                You own <b className="text-foreground">{holding.qty}</b> @ {fmtUSD(holding.avgCost)} avg
                <span className="text-muted-foreground"> · {quote.exchange ?? quote.kind}</span>
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <Skeleton className="h-10 w-48" />
          </div>
        )}
      </div>

      {/* Bento: two columns on desktop — chart + stats fill the left
          column, the trade ticket fills the right column top-to-bottom. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-4">
          <Card className="min-w-0">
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
                <StockChart candles={data} loading={loading} error={error} onRetry={retry} dark={dark} style={chartStyle} />
              )}
            </CardContent>
          </Card>

          {quote && (
            <Card className="min-w-0">
              <CardContent className="grid grid-cols-2 gap-2 py-4 sm:grid-cols-4" data-numeric>
                <StatTile label="Open" value={fmtUSD(quote.dayOpen)} />
                <StatTile label="Prev close" value={fmtUSD(quote.prevClose)} />
                <StatTile label="Day high" value={fmtUSD(quote.dayHigh)} />
                <StatTile label="Day low" value={fmtUSD(quote.dayLow)} />
                <StatTile label="Volume" value={quote.volume != null ? fmtNum(quote.volume) : "—"} />
                <StatTile label="Mkt cap" value={quote.marketCap ? fmtCompact(quote.marketCap) : "—"} />
                <StatTile label="Currency" value={quote.currency} />
                <StatTile label="Exchange" value={quote.exchange ?? "—"} />
              </CardContent>
            </Card>
          )}
        </div>

        {/* Ticket column: same top edge as the chart. On desktop it
            stretches down across the stats; on small screens it sizes
            to its content — no stretched dead space. */}
        <div className="min-w-0 lg:self-stretch">
          <div className="flex flex-col lg:h-full lg:min-h-[480px] lg:sticky lg:top-20">
            {quote ? <OrderTicket quote={quote} stretch /> : <Skeleton className="h-[380px] w-full" />}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md border px-3 py-2" data-numeric title={value}>
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="truncate text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}
