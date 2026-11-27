import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmtUSD(n: number, opts?: { sign?: boolean; digits?: number }) {
  const digits = opts?.digits ?? 2;
  const v = n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  if (opts?.sign && n > 0) return `+${v}`;
  return v;
}

export function fmtPct(n: number, opts?: { sign?: boolean }) {
  const v = `${Math.abs(n).toFixed(2)}%`;
  if (opts?.sign) return `${n > 0 ? "+" : n < 0 ? "−" : ""}${v}`;
  return `${n < 0 ? "−" : ""}${v}`;
}

export function fmtNum(n: number) {
  return n.toLocaleString("en-US");
}

export function fmtCompact(n: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n);
}
