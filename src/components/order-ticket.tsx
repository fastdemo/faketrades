import { useState } from "react";
import { useGame } from "@/game/store";
import type { Quote } from "@/providers/types";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./ui/dialog";
import { fmtUSD } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Side = "buy" | "sell";

export function OrderTicket({ quote, stretch }: { quote: Quote; stretch?: boolean }) {
  const { cash, holdings, buyMarket, sellMarket, placeOrder, lastError, clearError } = useGame();
  const [side, setSide] = useState<Side>("buy");
  const [type, setType] = useState<"market" | "limit" | "stop">("market");
  const [qtyStr, setQtyStr] = useState("1");
  const [priceStr, setPriceStr] = useState("");
  const [confirm, setConfirm] = useState(false);

  const qty = Math.floor(Number(qtyStr));
  const limitPrice = Number(priceStr);
  const holding = holdings.find((h) => h.symbol === quote.symbol);
  const estCost = Number.isFinite(qty) ? qty * (type === "market" ? quote.price : limitPrice || quote.price) : NaN;

  const problems: string[] = [];
  if (!Number.isInteger(qty) || qty <= 0) problems.push("Enter whole shares (1, 2, …).");
  if (type !== "market" && !(limitPrice > 0)) problems.push("Enter a trigger price.");
  if (side === "buy" && Number.isFinite(estCost) && estCost > cash)
    problems.push(`Needs ${fmtUSD(estCost)} but buying power is ${fmtUSD(cash)}.`);
  if (side === "sell" && (!holding || holding.qty < qty))
    problems.push(`You own ${holding?.qty ?? 0} shares of ${quote.symbol}.`);

  const valid = problems.length === 0;

  const submit = () => {
    if (!valid) return;
    if (type === "market") {
      if (side === "buy") {
        buyMarket(quote.symbol, qty, quote.price);
        toast.success(`Bought ${qty} ${quote.symbol} @ ${fmtUSD(quote.price)}`);
      } else {
        sellMarket(quote.symbol, qty, quote.price);
        toast.success(`Sold ${qty} ${quote.symbol} @ ${fmtUSD(quote.price)}`);
      }
    } else {
      placeOrder({ symbol: quote.symbol, side, type, qty, price: limitPrice });
      toast.success(
        `${side === "buy" ? "Buy" : "Sell"} ${type} queued: ${qty} ${quote.symbol} @ ${fmtUSD(limitPrice)}`
      );
    }
    setConfirm(false);
  };

  return (
    <Card className={stretch ? "flex h-full flex-1 flex-col" : undefined}>
      <CardHeader>
        <CardTitle>
          Trade {quote.symbol}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {fmtUSD(quote.price)}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className={stretch ? "flex flex-1 flex-col space-y-3" : "space-y-3"}>
        {/* Buy / Sell side-by-side — never a toggle you can misfire */}
        <div className="grid grid-cols-2 gap-2">
          <Button variant={side === "buy" ? "buy" : "outline"} onClick={() => setSide("buy")}>
            Buy
          </Button>
          <Button variant={side === "sell" ? "sell" : "outline"} onClick={() => setSide("sell")}>
            Sell
          </Button>
        </div>

        <div className="space-y-1.5">
          <Label>Order type</Label>
          <Select value={type} onValueChange={(v) => setType(v as typeof type)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="market">Market — fill now at {fmtUSD(quote.price)}</SelectItem>
              <SelectItem value="limit">Limit — fill at your price or better</SelectItem>
              <SelectItem value="stop">Stop — trigger when price crosses</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="qty">Shares</Label>
            <Input
              id="qty"
              inputMode="numeric"
              value={qtyStr}
              onChange={(e) => setQtyStr(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="1"
            />
          </div>
          {type !== "market" ? (
            <div className="space-y-1.5">
              <Label htmlFor="px">{type === "limit" ? "Limit price" : "Stop price"}</Label>
              <Input
                id="px"
                inputMode="decimal"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value.replace(/[^0-9.]/g, ""))}
                placeholder={quote.price.toFixed(2)}
              />
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Est. {side === "buy" ? "cost" : "proceeds"}</Label>
              <div className="flex h-9 items-center rounded-md border border-input bg-muted px-3 text-sm tabular-nums">
                {Number.isFinite(estCost) ? fmtUSD(estCost) : "—"}
              </div>
            </div>
          )}
        </div>

        {type !== "market" && (
          <p className="text-xs text-muted-foreground">
            Est. {side === "buy" ? "cost" : "proceeds"}:{" "}
            <b className="tabular-nums">{Number.isFinite(estCost) ? fmtUSD(estCost) : "—"}</b>.
            Order stays pending (GTC) and fills automatically when the live price touches it.
          </p>
        )}

        {problems.map((p) => (
          <p key={p} className="text-xs text-down">{p}</p>
        ))}
        {lastError && (
          <p className="text-xs text-down">
            {lastError} <button className="underline" onClick={clearError}>dismiss</button>
          </p>
        )}

        <div className="flex items-center justify-between text-xs text-muted-foreground" data-numeric>
          <span>Buying power <b className="text-foreground">{fmtUSD(cash)}</b></span>
          <span>Own <b className="text-foreground">{holding?.qty ?? 0}</b></span>
        </div>

        <div className={cn(stretch ? "mt-0 lg:mt-auto" : undefined)}>
          <Button
            className={cn("w-full", side === "buy" ? "" : "")}
            variant={side === "buy" ? "buy" : "sell"}
            disabled={!valid}
            onClick={() => (type === "market" ? submit() : setConfirm(true))}
          >
            {type === "market"
              ? `${side === "buy" ? "Buy" : "Sell"} ${Number.isFinite(qty) ? qty : "—"} @ market`
              : `Review ${type} order`}
          </Button>
        </div>

        <Dialog open={confirm} onOpenChange={setConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                Confirm {side} {type} order
              </DialogTitle>
              <DialogDescription>
                This uses fake money. The order fills automatically when the market price touches your trigger.
              </DialogDescription>
            </DialogHeader>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm" data-numeric>
              <dt className="text-muted-foreground">Symbol</dt><dd className="text-right font-semibold">{quote.symbol}</dd>
              <dt className="text-muted-foreground">Side</dt><dd className={cn("text-right font-semibold", side === "buy" ? "text-up" : "text-down")}>{side.toUpperCase()}</dd>
              <dt className="text-muted-foreground">Type</dt><dd className="text-right font-semibold capitalize">{type}</dd>
              <dt className="text-muted-foreground">Shares</dt><dd className="text-right font-semibold">{qty}</dd>
              <dt className="text-muted-foreground">Trigger</dt><dd className="text-right font-semibold">{fmtUSD(limitPrice)}</dd>
              <dt className="text-muted-foreground">Est. value</dt><dd className="text-right font-semibold">{fmtUSD(estCost)}</dd>
            </dl>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
              <Button variant={side === "buy" ? "buy" : "sell"} onClick={submit}>Place order</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
