import { useEffect } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "./dashboard";
import { useGame } from "@/game/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtUSD } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function HistoryPage() {
  useEffect(() => {
    document.title = "history - faketrades";
  }, []);
  const { trades } = useGame();
  const rows = [...trades].reverse();

  const download = () => {
    const csv = [
      "time,symbol,side,qty,price,realized_pnl",
      ...rows.map((t) =>
        [new Date(t.at).toISOString(), t.symbol, t.kind, t.qty, t.price, t.realizedPnl ?? ""].join(",")
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "faketrades-history.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <PageHeader title="History" sub="Your list of past transactions and trades." />
        {rows.length > 0 && (
          <Button variant="outline" size="sm" className="mt-1 shrink-0" onClick={download}>
            Export CSV
          </Button>
        )}
      </div>
      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No trades yet. <Link to="/" className="text-primary underline underline-offset-4">Make your first trade</Link>.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader><CardTitle>Trades ({rows.length})</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-numeric>
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-2 font-medium">Time</th>
                    <th className="py-2 pr-2 font-medium">Symbol</th>
                    <th className="py-2 pr-2 font-medium">Side</th>
                    <th className="py-2 pr-2 text-right font-medium">Qty</th>
                    <th className="py-2 pr-2 text-right font-medium">Price</th>
                    <th className="py-2 text-right font-medium">Realized</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id} className="border-b last:border-0 hover:bg-accent/50">
                      <td className="py-2 pr-2 text-xs text-muted-foreground">
                        {new Date(t.at).toLocaleString()}
                      </td>
                      <td className="py-2 pr-2">
                        <Link to={`/s/${t.symbol}`} className="font-semibold hover:underline">{t.symbol}</Link>
                      </td>
                      <td className={cn("py-2 pr-2 font-medium capitalize", t.kind === "buy" ? "text-up" : "text-down")}>{t.kind}</td>
                      <td className="py-2 pr-2 text-right">{t.qty}</td>
                      <td className="py-2 pr-2 text-right">{fmtUSD(t.price)}</td>
                      <td className={cn("py-2 text-right", t.realizedPnl == null ? "" : t.realizedPnl >= 0 ? "text-up" : "text-down")}>
                        {t.realizedPnl != null ? fmtUSD(t.realizedPnl, { sign: true }) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
