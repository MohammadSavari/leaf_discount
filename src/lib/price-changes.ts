import type { PricePoint } from './watchlist.ts';

export interface PriceChange {
  at: number;
  from: number;
  to: number;
}

// Every change in a price history, oldest first.
export function priceChanges(history: PricePoint[]): PriceChange[] {
  return history.flatMap((h, i) => {
    const before = history[i - 1];
    return before && before.p !== h.p ? [{ at: h.t, from: before.p, to: h.p }] : [];
  });
}

// The size of a change, rounded as it is shown.
export const changePercent = (c: PriceChange) => Math.round((Math.abs(c.to - c.from) / c.from) * 100);

export const lastChange = (history: PricePoint[]) => priceChanges(history).at(-1) ?? null;

// Only meaningful once the price has changed: a price seen once is always the lowest.
export const isLowest = (item: { sale: number; history: PricePoint[] }) =>
  lastChange(item.history) !== null && item.history.every(h => h.p >= item.sale);
