import { useState } from "react";
import { KeyRound, X } from "lucide-react";
import { getFinnhubKey, setFinnhubKey } from "@/providers/market-data";
import { dataProvider } from "@/providers/instance";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./ui/dialog";

/**
 * Data-source status + optional Finnhub key for real-time quotes.
 * Free key at finnhub.io (60 calls/min, CORS-open). Stored locally only.
 */
export function DataSourceBadge() {
  const [hasKey, setHasKey] = useState(() => !!getFinnhubKey());
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);

  const save = () => {
    setFinnhubKey(draft.trim() || null);
    setHasKey(!!draft.trim());
    setDraft("");
    setOpen(false);
    // force refresh of quotes with the new key
    window.location.reload();
  };

  const remove = () => {
    setFinnhubKey(null);
    setHasKey(false);
    setOpen(false);
    window.location.reload();
  };

  void dataProvider;

  return (
    <div className="border-b">
      <div className="mx-auto flex max-w-[1400px] items-center gap-2 px-4 py-1.5 text-[11px] text-muted-foreground">
        <span
          className="inline-block h-1.5 w-1.5 rounded-full"
          style={{ background: hasKey ? "var(--up)" : "var(--chart-3)" }}
        />
        <span>
          {hasKey
            ? "Live quotes via Finnhub · charts delayed"
            : "Delayed quotes (free relays) · add a free Finnhub key for live prices"}
        </span>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <button className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-primary hover:bg-accent">
              <KeyRound className="h-3 w-3" />
              {hasKey ? "Manage key" : "Add live key"}
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Real-time quotes (optional)</DialogTitle>
              <DialogDescription>
                Paste a free Finnhub API key for live US quotes (60 calls/min). Get one at{" "}
                <a
                  href="https://finnhub.io"
                  target="_blank"
                  rel="noreferrer"
                  className="underline"
                >
                  finnhub.io
                </a>
                . The key stays in your browser — nothing is sent anywhere except Finnhub. Without it, the game uses delayed free data.
              </DialogDescription>
            </DialogHeader>
            <Input
              placeholder="Finnhub API key"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              type="password"
            />
            <DialogFooter>
              {hasKey && (
                <Button variant="ghost" onClick={remove}>
                  <X className="h-3.5 w-3.5" /> Remove key
                </Button>
              )}
              <Button onClick={save} disabled={!draft.trim()}>
                Save key
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
