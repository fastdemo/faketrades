import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Briefcase, History, Home, Search, Settings, ShoppingCart, Star, TrendingUp } from "lucide-react";
import { dataProvider } from "@/providers/instance";
import { useSearch } from "@/providers/hooks";
import { useGame } from "@/game/store";
import { Input } from "./ui/input";
import { cn } from "@/lib/utils";

const SearchContext = createContext<{ open: () => void }>({ open: () => {} });

export const useCommandPalette = () => useContext(SearchContext);

const PAGES = [
  { label: "Market", to: "/", icon: Home },
  { label: "Portfolio", to: "/portfolio", icon: Briefcase },
  { label: "Orders", to: "/orders", icon: ShoppingCart },
  { label: "History", to: "/history", icon: History },
  { label: "Settings", to: "/settings", icon: Settings },
];

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const openPalette = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const ctx = useMemo(() => ({ open: openPalette }), [openPalette]);

  return (
    <SearchContext.Provider value={ctx}>
      {children}
      {open && <Palette onClose={close} />}
    </SearchContext.Provider>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const { results, loading } = useSearch(dataProvider, q);
  const { watchlist, toggleWatch } = useGame();
  const navigate = useNavigate();

  const pageHits = PAGES.filter((p) =>
    q.trim() === "" ? true : p.label.toLowerCase().includes(q.trim().toLowerCase())
  );
  const showPages = pageHits.length > 0;
  const items: { key: string; run: () => void }[] = useMemo(
    () => [
      ...pageHits.map((p) => ({
        key: `page:${p.to}`,
        run: () => navigate(p.to),
      })),
      ...results.map((r) => ({
        key: `sym:${r.symbol}`,
        run: () => navigate(`/s/${r.symbol}`),
      })),
    ],
    // navigate/results/pageHits are stable per render; memo on values
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, results]
  );

  useEffect(() => setIdx(0), [q, results.length]);

  const go = (i: number) => {
    const item = items[i];
    if (!item) return;
    item.run();
    onClose();
    setQ("");
    setIdx(0);
  };

  return (
    <div
      className="palette-overlay fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4 pt-[15vh] backdrop-blur-sm"
      onMouseDown={onClose}
      role="dialog"
      aria-label="Search"
    >
      <div
        className="palette-panel w-full max-w-lg overflow-hidden rounded-xl border bg-card shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIdx((i) => Math.min(i + 1, items.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                if (items.length) go(idx);
                else if (q.trim()) {
                  onClose();
                  navigate(`/s/${q.trim().toUpperCase()}`);
                  setQ("");
                }
              }
            }}
            placeholder="Search stocks, ETFs, or pages…"
            className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          />
          <kbd className="hidden shrink-0 rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground sm:block">
            esc
          </kbd>
        </div>
        <div className="max-h-[40vh] overflow-y-auto p-1.5">
          {q.trim() === "" && (
            <>
              <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Go to
              </p>
              {PAGES.map((p) => (
                <PaletteRow
                  key={p.to}
                  icon={<p.icon className="h-4 w-4 text-muted-foreground" />}
                  title={p.label}
                  sub="Page"
                  onSelect={() => {
                    onClose();
                    navigate(p.to);
                  }}
                />
              ))}
              {watchlist.length > 0 && (
                <>
                  <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Watchlist
                  </p>
                  {watchlist.slice(0, 5).map((s) => (
                    <PaletteRow
                      key={s}
                      icon={<TrendingUp className="h-4 w-4 text-muted-foreground" />}
                      title={s}
                      sub="Symbol"
                      onSelect={() => {
                        onClose();
                        navigate(`/s/${s}`);
                      }}
                    />
                  ))}
                </>
              )}
            </>
          )}
          {q.trim() !== "" && (
            <>
              {showPages && (
                <>
                  <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Pages
                  </p>
                  {pageHits.map((p, i) => (
                    <PaletteRow
                      key={p.to}
                      icon={<p.icon className="h-4 w-4 text-muted-foreground" />}
                      title={p.label}
                      sub="Page"
                      active={idx === i}
                      onSelect={() => go(i)}
                      onHover={() => setIdx(i)}
                    />
                  ))}
                </>
              )}
              <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Symbols {loading ? "· searching…" : ""}
              </p>
              {!loading && results.length === 0 && (
                <button
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent"
                  onClick={() => {
                    onClose();
                    navigate(`/s/${q.trim().toUpperCase()}`);
                    setQ("");
                  }}
                >
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <span>
                    Open <b>{q.trim().toUpperCase()}</b>
                  </span>
                </button>
              )}
              {results.map((r, j) => {
                const i = pageHits.length + j;
                return (
                  <div
                    key={r.symbol}
                    className={cn(
                      "flex items-center gap-1 rounded-md",
                      idx === i && "bg-accent"
                    )}
                    onMouseEnter={() => setIdx(i)}
                  >
                    <button
                      className="flex flex-1 items-center gap-2.5 px-2.5 py-2 text-left text-sm"
                      onClick={() => go(i)}
                    >
                      <TrendingUp className="h-4 w-4 text-muted-foreground" />
                      <span className="font-semibold">{r.symbol}</span>
                      <span className="truncate text-xs text-muted-foreground">{r.name}</span>
                      {r.exchange && (
                        <span className="ml-auto text-[11px] text-muted-foreground">{r.exchange}</span>
                      )}
                    </button>
                    <button
                      className="rounded p-1.5 text-muted-foreground hover:text-foreground"
                      title={watchlist.includes(r.symbol) ? "Remove from watchlist" : "Add to watchlist"}
                      onClick={() => toggleWatch(r.symbol)}
                    >
                      <Star
                        className={cn(
                          "h-3.5 w-3.5",
                          watchlist.includes(r.symbol) && "fill-primary text-primary"
                        )}
                      />
                    </button>
                  </div>
                );
              })}
            </>
          )}
        </div>
        <div className="flex items-center gap-3 border-t px-4 py-2 text-[11px] text-muted-foreground">
          <span><kbd className="rounded border px-1">↑↓</kbd> navigate</span>
          <span><kbd className="rounded border px-1">↵</kbd> open</span>
          <span className="ml-auto"><kbd className="rounded border px-1">⌘K</kbd> anytime</span>
        </div>
      </div>
    </div>
  );
}

function PaletteRow({
  icon,
  title,
  sub,
  active,
  onSelect,
  onHover,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  active?: boolean;
  onSelect: () => void;
  onHover?: () => void;
}) {
  return (
    <button
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent",
        active && "bg-accent"
      )}
      onClick={onSelect}
      onMouseEnter={onHover}
    >
      {icon}
      <span className="font-medium">{title}</span>
      <span className="ml-auto text-[11px] text-muted-foreground">{sub}</span>
    </button>
  );
}
