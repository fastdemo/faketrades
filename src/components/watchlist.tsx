import { Link } from "react-router-dom";
import { Star, X } from "lucide-react";
import type { Quote } from "@/providers/types";
import { fmtUSD, fmtPct } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Skeleton } from "./ui/skeleton";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";

export function Watchlist({
  symbols,
  quotes,
  onToggle,
  bare,
}: {
  symbols: string[];
  quotes: Map<string, Quote>;
  onToggle: (s: string) => void;
  bare?: boolean;
}) {
  const list = (
    <div className="space-y-1">
      {symbols.length === 0 && (
        <p className="py-4 text-center text-xs text-muted-foreground">
          Star symbols from search to build your watchlist.
        </p>
      )}
      {symbols.map((s) => {
        const q = quotes.get(s);
        if (!q)
          return (
            <div key={s} className="flex items-center justify-between rounded-md px-2 py-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-16" />
            </div>
          );
        const up = q.change >= 0;
        return (
          <div
            key={s}
            className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent"
          >
            <Link to={`/s/${s}`} className="flex min-w-0 flex-1 items-center gap-3">
              <span className="w-16 shrink-0 font-semibold text-sm">{s}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{q.name}</span>
              <span className="text-right text-sm tabular-nums" data-numeric>
                {fmtUSD(q.price)}
                <span className={cn("ml-2 text-xs", up ? "text-up" : "text-down")}>
                  {fmtPct(q.changePct, { sign: true })}
                </span>
              </span>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 opacity-0 group-hover:opacity-100"
              onClick={() => onToggle(s)}
              title="Remove"
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        );
      })}
    </div>
  );
  if (bare) return list;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-1.5">
          <Star className="h-3.5 w-3.5 text-primary" /> Watchlist
        </CardTitle>
        <span className="text-[11px] text-muted-foreground">delayed</span>
      </CardHeader>
      <CardContent className="space-y-1">{list}</CardContent>
    </Card>
  );
}
