import { cn } from "@/lib/utils";
import { fmtPct, fmtUSD } from "@/lib/utils";

/** Price with directional color — green up / red down, tabular numbers. */
export function PriceChange({
  change,
  changePct,
  className,
  digits = 2,
}: {
  change: number;
  changePct: number;
  className?: string;
  digits?: number;
}) {
  const up = change > 0;
  const flat = change === 0;
  return (
    <span
      data-numeric
      className={cn(
        "tabular-nums",
        flat ? "text-muted-foreground" : up ? "text-up" : "text-down",
        className
      )}
    >
      {fmtUSD(change, { sign: true, digits })} ({fmtPct(changePct, { sign: true })})
    </span>
  );
}

/** Inline directional arrow + value, for compact rows. */
export function Delta({ value, pct, className }: { value: number; pct: number; className?: string }) {
  const up = value >= 0;
  return (
    <span
      data-numeric
      className={cn("tabular-nums", up ? "text-up" : "text-down", className)}
    >
      {up ? "▲" : "▼"} {fmtUSD(Math.abs(value))} ({fmtPct(Math.abs(pct))})
    </span>
  );
}
