import { useEffect, useState } from "react";
import { KeyRound, Monitor, Moon, RotateCcw, Sun, Trash2, X, CandlestickChart, TrendingUp } from "lucide-react";
import { PageHeader } from "./dashboard";
import { useGame } from "@/game/store";
import { getFinnhubKey, setFinnhubKey } from "@/providers/market-data";
import { useTheme, useChartStyle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SettingsPage() {
  const { reset } = useGame();
  const { mode, setMode } = useTheme();
  const { style, setStyle } = useChartStyle();

  useEffect(() => {
    document.title = "settings - faketrades";
  }, []);
  const [hasKey, setHasKey] = useState(() => !!getFinnhubKey());
  const [draft, setDraft] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const saveKey = () => {
    setFinnhubKey(draft.trim() || null);
    setHasKey(!!draft.trim());
    setDraft("");
    window.location.reload();
  };

  const removeKey = () => {
    setFinnhubKey(null);
    setHasKey(false);
    setDraft("");
    window.location.reload();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <PageHeader title="Settings" sub="Appearance, market data, and game management." />

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>Theme and chart style save automatically and apply everywhere.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Theme</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={mode === "auto" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("auto")}
                className="gap-1.5"
              >
                <Monitor className="h-3.5 w-3.5" /> Auto
              </Button>
              <Button
                variant={mode === "light" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("light")}
                className="gap-1.5"
              >
                <Sun className="h-3.5 w-3.5" /> Light
              </Button>
              <Button
                variant={mode === "dark" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("dark")}
                className="gap-1.5"
              >
                <Moon className="h-3.5 w-3.5" /> Dark
              </Button>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">Default stock chart</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant={style === "line" ? "default" : "outline"}
                size="sm"
                onClick={() => setStyle("line")}
                className="gap-1.5"
              >
                <TrendingUp className="h-3.5 w-3.5" /> Line
              </Button>
              <Button
                variant={style === "candles" ? "default" : "outline"}
                size="sm"
                onClick={() => setStyle("candles")}
                className="gap-1.5"
              >
                <CandlestickChart className="h-3.5 w-3.5" /> Candles
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <KeyRound className="h-4 w-4" /> Market data
          </CardTitle>
          <CardDescription>
            Paste a free Finnhub API key for live US quotes (60 calls/min). Get one at{" "}
            <a href="https://finnhub.io" target="_blank" rel="noreferrer" className="underline">
              finnhub.io
            </a>
            . The key stays in your browser — nothing is sent anywhere except Finnhub. Without it, the game uses
            delayed free data.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: hasKey ? "var(--up)" : "var(--chart-3)" }}
            />
            <span className="text-muted-foreground">
              {hasKey ? "Live quotes via Finnhub · charts delayed" : "Delayed quotes (free relays)"}
            </span>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="finnhub-key">{hasKey ? "Replace key" : "Finnhub API key"}</Label>
            <div className="flex gap-2">
              <Input
                id="finnhub-key"
                placeholder="Paste key…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                type="password"
              />
              <Button onClick={saveKey} disabled={!draft.trim()}>
                Save
              </Button>
            </div>
          </div>
          {hasKey && (
            <Button variant="ghost" size="sm" onClick={removeKey}>
              <X className="h-3.5 w-3.5" /> Remove key
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            <RotateCcw className="h-4 w-4" /> Reset game
          </CardTitle>
          <CardDescription>
            Cash goes back to $5,000 and all positions, orders, and history are cleared. This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!confirmReset ? (
            <Button variant="destructive" onClick={() => setConfirmReset(true)}>
              <Trash2 className="h-4 w-4" /> Reset game…
            </Button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm font-medium">Are you sure? Everything will be wiped.</p>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  onClick={() => {
                    reset();
                    setConfirmReset(false);
                  }}
                >
                  Yes, reset to $5,000
                </Button>
                <Button variant="outline" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
