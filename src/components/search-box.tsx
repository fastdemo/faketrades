import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Star } from "lucide-react";
import { MarketDataProvider } from "@/providers/market-data";
import { useSearch } from "@/providers/hooks";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

const provider = new MarketDataProvider();

export function SearchBox({
  watchlist,
  onToggleWatch,
  compact,
}: {
  watchlist: Set<string>;
  onToggleWatch: (s: string) => void;
  compact?: boolean;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const { results, loading } = useSearch(provider, q);
  const navigate = useNavigate();

  return (
    <div className={cn("relative", compact ? "w-44 sm:w-56" : "w-full")}>
      <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        placeholder="Search symbols…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && q.trim()) {
            navigate(`/s/${q.trim().toUpperCase()}`);
            setOpen(false);
          }
        }}
        className="pl-8"
      />
      {open && q.trim().length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-md border bg-popover shadow-lg">
          {loading && <div className="px-3 py-2 text-xs text-muted-foreground">Searching…</div>}
          {!loading && results.length === 0 && (
            <button
              className="block w-full px-3 py-2 text-left text-sm hover:bg-accent"
              onMouseDown={() => {
                navigate(`/s/${q.trim().toUpperCase()}`);
                setOpen(false);
              }}
            >
              Open <b>{q.trim().toUpperCase()}</b>
            </button>
          )}
          {results.map((r) => (
            <div key={r.symbol} className="flex items-center gap-1 px-1 hover:bg-accent">
              <button
                className="flex flex-1 items-center gap-2 px-2 py-2 text-left text-sm"
                onMouseDown={() => {
                  navigate(`/s/${r.symbol}`);
                  setQ("");
                  setOpen(false);
                }}
              >
                <span className="font-semibold">{r.symbol}</span>
                <span className="truncate text-xs text-muted-foreground">{r.name}</span>
              </button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onToggleWatch(r.symbol);
                }}
              >
                <Star className={cn("h-3.5 w-3.5", watchlist.has(r.symbol) && "fill-yellow-400 text-yellow-400")} />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
