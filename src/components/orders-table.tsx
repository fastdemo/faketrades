import { Link } from "react-router-dom";
import { useGame } from "@/game/store";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { fmtUSD } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function OrdersTable({ limit }: { limit?: number }) {
  const { orders, cancelOrder } = useGame();
  const rows = (limit ? orders.filter((o) => o.status === "pending").slice(0, limit) : orders);
  if (rows.length === 0)
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          No {limit ? "pending" : ""} orders. Place a limit or stop order from any stock page.
        </CardContent>
      </Card>
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{limit ? "Pending orders" : "All orders"}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-numeric>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 font-medium">Symbol</th>
                <th className="py-2 pr-2 font-medium">Side</th>
                <th className="py-2 pr-2 font-medium">Type</th>
                <th className="py-2 pr-2 text-right font-medium">Qty</th>
                <th className="py-2 pr-2 text-right font-medium">Trigger</th>
                <th className="py-2 pr-2 text-right font-medium">Status</th>
                {!limit && <th className="py-2 text-right font-medium">Filled at</th>}
                <th className="py-2 text-right font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="border-b last:border-0 hover:bg-accent/50">
                  <td className="py-2 pr-2">
                    <Link to={`/s/${o.symbol}`} className="font-semibold hover:underline">{o.symbol}</Link>
                  </td>
                  <td className={cn("py-2 pr-2 font-medium capitalize", o.side === "buy" ? "text-up" : "text-down")}>{o.side}</td>
                  <td className="py-2 pr-2 capitalize">{o.type}</td>
                  <td className="py-2 pr-2 text-right">{o.qty}</td>
                  <td className="py-2 pr-2 text-right">{o.price != null ? fmtUSD(o.price) : "market"}</td>
                  <td className="py-2 pr-2 text-right capitalize text-muted-foreground">{o.status}</td>
                  {!limit && (
                    <td className="py-2 text-right">{o.fillPrice != null ? fmtUSD(o.fillPrice) : "—"}</td>
                  )}
                  <td className="py-2 text-right">
                    {o.status === "pending" && (
                      <Button variant="ghost" size="sm" onClick={() => cancelOrder(o.id)}>Cancel</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
