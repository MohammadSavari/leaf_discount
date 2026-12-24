import type { PricePoint } from './watchlist.ts';

export interface Scale {
  min: number;
  max: number;
  ticks: number[];
}

// A price axis with 3 to 6 round labels that covers every value.
export function priceScale(values: number[]): Scale {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low || high * 0.2;
  const rough = span / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map(n => n * power).find(n => n >= rough) ?? rough;
  const first = Math.max(0, Math.floor((low - span * 0.05) / step));
  const last = Math.ceil((high + span * 0.05) / step);
  const ticks = Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)));
  return { min: ticks[0] ?? low, max: ticks.at(-1) ?? high, ticks };
}

// A price holds until the next point, so the line moves only sideways or straight up and down.
export function stepPath(history: PricePoint[], end: number, x: (t: number) => number, y: (p: number) => number) {
  const [first, ...rest] = history;
  if (!first) return '';
  const n = (v: number) => v.toFixed(1);
  const steps = rest.map(h => `H${n(x(h.t))}V${n(y(h.p))}`).join('');
  return `M${n(x(first.t))} ${n(y(first.p))}${steps}H${n(x(end))}`;
}

// The price that held at a moment.
export const priceAt = (history: PricePoint[], t: number) =>
  history.findLast(h => h.t <= t)?.p ?? history[0]?.p;
