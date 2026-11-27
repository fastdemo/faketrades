import { Link } from "react-router-dom";
import type { Quote } from "@/providers/types";
import { unrealizedPnl, type Holding } from "@/game/engine";
import { fmtPct, fmtUSD } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function HoldingsTable({
  holdings,
  quotes,
  compact,
}: {
  holdings: Holding[];
  quotes: Map<string, Quote>;
  compact?: boolean;
}) {
  if (holdings.length === 0)
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No positions yet.{" "}
          <Link to="/" className="text-primary underline underline-offset-4">
            Find a stock to buy
          </Link>
          .
        </CardContent>
      </Card>
    );
  return (
    <Card>
      {!compact && (
        <CardHeader>
          <CardTitle>Positions</CardTitle>
        </CardHeader>
      )}
      <CardContent className={compact ? "pt-4" : ""}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-numeric>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Symbol</th>
                <th className="py-2 pr-2 text-right font-medium">Qty</th>
                <th className="py-2 pr-2 text-right font-medium">Avg cost</th>
                <th className="py-2 pr-2 text-right font-medium">Price</th>
                <th className="py-2 pr-2 text-right font-medium">Value</th>
                <th className="py-2 text-right font-medium">Unrealized</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((h) => {
                const q = quotes.get(h.symbol);
                const px = q?.price;
                const pnl = px != null ? unrealizedPnl(h, px) : null;
                return (
                  <tr key={h.symbol} className="border-b last:border-0 hover:bg-accent/50">
                    <td className="py-2 pr-2">
                      <Link to={`/s/${h.symbol}`} className="font-semibold hover:underline">
                        {h.symbol}
                      </Link>
                    </td>
                    <td className="py-2 pr-2 text-right">{h.qty}</td>
                    <td className="py-2 pr-2 text-right">{fmtUSD(h.avgCost)}</td>
                    <td className="py-2 pr-2 text-right">{px != null ? fmtUSD(px) : "…"}</td>
                    <td className="py-2 pr-2 text-right font-medium">
                      {px != null ? fmtUSD(px * h.qty) : "…"}
                    </td>
                    <td className={cn("py-2 text-right", pnl == null ? "" : pnl.value >= 0 ? "text-up" : "text-down")}>
                      {pnl ? `${fmtUSD(pnl.value, { sign: true })} (${fmtPct(pnl.pct, { sign: true })})` : "…"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
