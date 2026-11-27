import { create } from "zustand";
import type { Quote } from "../providers/types";
import {
  checkPendingFills,
  fillMarket,
  loadGame,
  resetGame as resetEngine,
  saveGame,
  type GameState,
  type Order,
  type OrderType,
  type Side,
  uid,
} from "./engine";

interface GameStore extends GameState {
  /** latest known quotes by symbol */
  quotes: Map<string, Quote>;
  setQuotes: (quotes: Quote[]) => void;
  buyMarket: (symbol: string, qty: number, price: number) => void;
  sellMarket: (symbol: string, qty: number, price: number) => void;
  placeOrder: (o: {
    symbol: string;
    side: Side;
    type: OrderType;
    qty: number;
    price?: number;
  }) => void;
  cancelOrder: (id: string) => void;
  toggleWatch: (symbol: string) => void;
  reset: () => void;
  lastError: string | null;
  clearError: () => void;
}

function persist(s: GameStore) {
  saveGame({
    version: 1,
    cash: s.cash,
    holdings: s.holdings,
    orders: s.orders,
    trades: s.trades,
    watchlist: s.watchlist,
    createdAt: s.createdAt,
  });
}

export const useGame = create<GameStore>((set) => ({
  ...loadGame(),
  quotes: new Map(),
  lastError: null,

  setQuotes: (quotes) =>
    set((s) => {
      const nextQuotes = new Map(s.quotes);
      for (const q of quotes) nextQuotes.set(q.symbol, q);
      // sweep pending limit/stop orders against fresh ticks
      const ticks = new Map<string, number>();
      for (const q of quotes) ticks.set(q.symbol, q.price);
      const base: GameState = {
        version: 1,
        cash: s.cash,
        holdings: s.holdings,
        orders: s.orders,
        trades: s.trades,
        watchlist: s.watchlist,
        createdAt: s.createdAt,
      };
      const { state } = checkPendingFills(base, ticks);
      const next = { ...s, ...state, quotes: nextQuotes };
      persist(next);
      return next;
    }),

  buyMarket: (symbol, qty, price) =>
    set((s) => {
      try {
        const base: GameState = {
          version: 1,
          cash: s.cash,
          holdings: s.holdings,
          orders: s.orders,
          trades: s.trades,
          watchlist: s.watchlist,
          createdAt: s.createdAt,
        };
        const next = { ...s, ...fillMarket(base, symbol, "buy", qty, price) };
        persist(next);
        return { ...next, lastError: null };
      } catch (e) {
        return { lastError: e instanceof Error ? e.message : "Order failed" };
      }
    }),

  sellMarket: (symbol, qty, price) =>
    set((s) => {
      try {
        const base: GameState = {
          version: 1,
          cash: s.cash,
          holdings: s.holdings,
          orders: s.orders,
          trades: s.trades,
          watchlist: s.watchlist,
          createdAt: s.createdAt,
        };
        const next = { ...s, ...fillMarket(base, symbol, "sell", qty, price) };
        persist(next);
        return { ...next, lastError: null };
      } catch (e) {
        return { lastError: e instanceof Error ? e.message : "Order failed" };
      }
    }),

  placeOrder: (o) =>
    set((s) => {
      if (!Number.isInteger(o.qty) || o.qty <= 0)
        return { lastError: "Quantity must be a whole share" };
      if ((o.type === "limit" || o.type === "stop") && !(o.price && o.price > 0))
        return { lastError: "Enter a trigger price" };
      const order: Order = {
        id: uid(),
        symbol: o.symbol.toUpperCase(),
        side: o.side,
        type: o.type,
        qty: o.qty,
        price: o.price,
        status: "pending",
        createdAt: Date.now(),
      };
      const next = { ...s, orders: [order, ...s.orders], lastError: null };
      persist(next);
      return next;
    }),

  cancelOrder: (id) =>
    set((s) => {
      const next = {
        ...s,
        orders: s.orders.map((o) =>
          o.id === id ? { ...o, status: "cancelled" as const } : o
        ),
      };
      persist(next);
      return next;
    }),

  toggleWatch: (symbol) =>
    set((s) => {
      const sym = symbol.toUpperCase();
      const watchlist = s.watchlist.includes(sym)
        ? s.watchlist.filter((x) => x !== sym)
        : [...s.watchlist, sym];
      const next = { ...s, watchlist };
      persist(next);
      return next;
    }),

  reset: () =>
    set(() => ({ ...resetEngine(), quotes: new Map(), lastError: null })),

  clearError: () => set({ lastError: null }),
}));
