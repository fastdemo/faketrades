import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "auto" | "light" | "dark";
export type ChartStyle = "line" | "candles";

const THEME_KEY = "faketrades.theme";
const CHART_KEY = "faketrades.chart";

function systemDark() {
  if (typeof window === "undefined" || !window.matchMedia) return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function readMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark" || saved === "auto") return saved;
  } catch {
    /* ignore */
  }
  return "auto";
}

function readChart(): ChartStyle {
  try {
    const saved = localStorage.getItem(CHART_KEY);
    if (saved === "line" || saved === "candles") return saved;
  } catch {
    /* ignore */
  }
  return "line";
}

function applyMode(mode: ThemeMode, sysDark: boolean) {
  const dark = mode === "auto" ? sysDark : mode === "dark";
  document.documentElement.classList.toggle("dark", dark);
}

/** Theme preference: auto (follows device), light, or dark. Saved. */
export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => readMode());
  const [sysDark, setSysDark] = useState(() => systemDark());
  const dark = mode === "auto" ? sysDark : mode === "dark";

  useEffect(() => {
    applyMode(mode, sysDark);
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      /* ignore */
    }
  }, [mode, sysDark]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    try {
      localStorage.setItem(THEME_KEY, m);
    } catch {
      /* ignore */
    }
  }, []);

  return { mode, setMode, dark, setDark: (d: boolean) => setMode(d ? "dark" : "light") };
}

/** Chart style preference: modern line (default) or candles. Saved. */
export function useChartStyle() {
  const [style, setStyleState] = useState<ChartStyle>(() => readChart());

  useEffect(() => {
    try {
      localStorage.setItem(CHART_KEY, style);
    } catch {
      /* ignore */
    }
  }, [style]);

  const setStyle = useCallback((s: ChartStyle) => {
    setStyleState(s);
    try {
      localStorage.setItem(CHART_KEY, s);
    } catch {
      /* ignore */
    }
  }, []);

  return { style, setStyle };
}
