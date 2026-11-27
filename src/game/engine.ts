/**
 * Game engine — pure functions for fills + P&L. No React, no I/O.
 * Easy to unit-test and to reuse when crypto/polymarket arrive.
 */

export const STARTING_CASH = 5000;

export type Side = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop";
export type OrderStatus = "pending" | "filled" | "cancelled";
export type TradeKind = "buy" | "sell";

export interface Holding {
  symbol: string;
  qty: number; // whole shares v1
  avgCost: number;
}

export interface Order {
  id: string;
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  /** limit/stop trigger price */
  price?: number;
  status: OrderStatus;
  createdAt: number;
  filledAt?: number;
  fillPrice?: number;
}

export interface Trade {
  id: string;
  symbol: string;
  kind: TradeKind;
  qty: number;
  price: number;
  at: number;
  realizedPnl?: number;
}

export interface GameState {
  version: 1;
  cash: number;
  holdings: Holding[];
  orders: Order[];
  trades: Trade[];
  watchlist: string[];
  createdAt: number;
}

export function freshGame(): GameState {
  return {
    version: 1,
    cash: STARTING_CASH,
    holdings: [],
    orders: [],
    trades: [],
    watchlist: ["AAPL", "NVDA", "TSLA", "MSFT", "SPY"],
    createdAt: Date.now(),
  };
}

export function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function holdingFor(state: GameState, symbol: string) {
  return state.holdings.find((h) => h.symbol === symbol);
}

export function portfolioValue(
  state: GameState,
  prices: Map<string, number>
): { equity: number; positionsValue: number } {
  let positionsValue = 0;
  for (const h of state.holdings) {
    const p = prices.get(h.symbol);
    if (p != null) positionsValue += h.qty * p;
  }
  return { equity: state.cash + positionsValue, positionsValue };
}

export function unrealizedPnl(h: Holding, price: number) {
  const v = (price - h.avgCost) * h.qty;
  const pct = h.avgCost ? ((price - h.avgCost) / h.avgCost) * 100 : 0;
  return { value: v, pct };
}

export interface FillCheck {
  order: Order;
  fillPrice: number;
}

/** Market orders fill immediately at the given last price. */
export function fillMarket(
  state: GameState,
  symbol: string,
  side: Side,
  qty: number,
  lastPrice: number,
  now = Date.now()
): GameState {
  const sym = symbol.toUpperCase();
  const cost = qty * lastPrice;
  if (!Number.isFinite(lastPrice) || lastPrice <= 0)
    throw new Error("No price available");
  if (!Number.isInteger(qty) || qty <= 0) throw new Error("Quantity must be a whole share");

  if (side === "buy") {
    if (cost > state.cash) throw new Error("Not enough buying power");
    const prev = holdingFor(state, sym);
    const next: Holding[] = state.holdings
      .filter((h) => h.symbol !== sym)
      .concat([
        {
          symbol: sym,
          qty: (prev?.qty ?? 0) + qty,
          avgCost: prev
            ? (prev.avgCost * prev.qty + cost) / (prev.qty + qty)
            : lastPrice,
        },
      ]);
    return {
      ...state,
      cash: state.cash - cost,
      holdings: next,
      trades: [
        ...state.trades,
        { id: uid(), symbol: sym, kind: "buy", qty, price: lastPrice, at: now },
      ],
    };
  }

  const prev = holdingFor(state, sym);
  if (!prev || prev.qty < qty) throw new Error("Not enough shares to sell");
  const realized = (lastPrice - prev.avgCost) * qty;
  const remaining = prev.qty - qty;
  return {
    ...state,
    cash: state.cash + cost,
    holdings:
      remaining === 0
        ? state.holdings.filter((h) => h.symbol !== sym)
        : state.holdings.map((h) =>
            h.symbol === sym ? { ...h, qty: remaining } : h
          ),
    trades: [
      ...state.trades,
      {
        id: uid(),
        symbol: sym,
        kind: "sell",
        qty,
        price: lastPrice,
        at: now,
        realizedPnl: realized,
      },
    ],
  };
}

/**
 * Check pending limit/stop orders against the latest tick.
 * Buy limit fills when price <= limit; sell limit when price >= limit.
 * Buy stop fills when price >= stop; sell stop when price <= stop.
 */
export function checkPendingFills(
  state: GameState,
  ticks: Map<string, number>,
  now = Date.now()
): { state: GameState; fills: FillCheck[] } {
  const fills: FillCheck[] = [];
  let next = state;
  for (const o of state.orders) {
    if (o.status !== "pending") continue;
    const px = ticks.get(o.symbol);
    if (px == null || o.price == null) continue;
    const hit =
      o.side === "buy"
        ? o.type === "limit"
          ? px <= o.price
          : px >= o.price
        : o.type === "limit"
          ? px >= o.price
          : px <= o.price;
    if (!hit) continue;
    try {
      next = fillMarket(next, o.symbol, o.side, o.qty, px, now);
      fills.push({ order: o, fillPrice: px });
      next = {
        ...next,
        orders: next.orders.map((x) =>
          x.id === o.id
            ? { ...x, status: "filled" as const, filledAt: now, fillPrice: px }
            : x
        ),
      };
    } catch {
      // insufficient funds/shares at fill time — leave pending
    }
  }
  return { state: next, fills };
}

export function realizedTotal(state: GameState) {
  return state.trades.reduce((a, t) => a + (t.realizedPnl ?? 0), 0);
}

/**
 * Equity curve points from the trade ledger.
 * Starts at STARTING_CASH at account creation, steps each trade's
 * realized P&L (sells), then appends the current live equity as the last
 * point so the curve always ends at "now".
 */
export function equityCurve(
  state: GameState,
  liveEquity: number
): { time: number; value: number }[] {
  const pts: { time: number; value: number }[] = [
    { time: Math.floor(state.createdAt / 1000), value: STARTING_CASH },
  ];
  let running = STARTING_CASH;
  const sells = [...state.trades]
    .filter((t) => t.kind === "sell" && t.realizedPnl != null)
    .sort((a, b) => a.at - b.at);
  // Buys don't change equity by themselves (cash → shares at market value),
  // so only realized P&L moves the historical curve.
  for (const t of sells) {
    running += t.realizedPnl ?? 0;
    pts.push({ time: Math.floor(t.at / 1000), value: running });
  }
  const now = Math.floor(Date.now() / 1000);
  const last = pts[pts.length - 1];
  if (last && now > last.time) pts.push({ time: now, value: liveEquity });
  return pts;
}

const KEY = "faketrades.v1";

export function loadGame(): GameState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshGame();
    const parsed = JSON.parse(raw) as GameState;
    if (parsed.version !== 1) return freshGame();
    return parsed;
  } catch {
    return freshGame();
  }
}

export function saveGame(state: GameState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full / private mode — game still works in memory
  }
}

export function resetGame(): GameState {
  const g = freshGame();
  saveGame(g);
  return g;
}
