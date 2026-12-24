import { fold, type DealType } from './deals.ts';
import { DAYS, isRecent, readList, readOne, WATCHED, writeAddress, type Params } from './filters.ts';
import { dayOf } from './format.ts';
import { changePercent, type PriceChange } from './price-changes.ts';
import { readPriceText } from './sync-data.ts';

// Filters for the price changes. Like those in filters.ts, they live in the page address.

export interface ItemChange extends PriceChange {
  id: string;
  name: string;
  brand: string;
  href: string;
  type: DealType | null; // type, sale and seenAt are the item's latest, not those of this change
  sale: number;
  seenAt: number;
  watched: boolean;
  ended: boolean;
  lowest: boolean; // now at the lowest price seen
}

export const CHANGE_SORTS = ['newest', 'oldest', 'drop', 'rise', 'low', 'high'] as const;
export type ChangeOrder = (typeof CHANGE_SORTS)[number];
export const SIZES = [5, 10, 20, 30, 40, 50, 60, 70];

export interface ChangeChoice {
  text: string;
  not: string; // words that must not appear
  brands: string[];
  change: '' | 'down' | 'up';
  within: number; // days since the change; 0 for any time
  from: string; // first and last day, as 2026-12-31; they replace "within"
  to: string;
  by: number; // smallest change, in percent
  min: number | null; // price after the change
  max: number | null;
  lowest: boolean;
  discounted: boolean; // leaves out items that are at their regular price again
  watched: '' | (typeof WATCHED)[number];
  sort: ChangeOrder;
}

export const ALL_CHANGES: ChangeChoice = {
  text: '', not: '', brands: [], change: '', within: 0, from: '', to: '', by: 0, min: null, max: null,
  lowest: false, discounted: false, watched: '', sort: 'newest',
};

function readDay(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const date = new Date(`${value}T00:00:00Z`);
  // An impossible day, such as February 30, is either refused or moved to another day.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : '';
}

// Reads the filters from the page address. Anything unusable counts as not set.
export function readChangeChoice(params: Params): ChangeChoice {
  const one = (key: string) => readOne(params, key);
  const oneOf = <T extends string | number>(key: string, allowed: readonly T[]) => allowed.find(v => String(v) === one(key));
  let [from, to] = [readDay(one('from')), readDay(one('to'))];
  if (from && to && from > to) [from, to] = [to, from];
  return {
    text: one('text').trim(),
    not: one('not').trim(),
    brands: readList(params, 'brand'),
    change: oneOf('change', ['down', 'up'] as const) ?? '',
    within: from || to ? 0 : oneOf('within', DAYS) ?? 0,
    from,
    to,
    by: oneOf('by', SIZES) ?? 0,
    min: readPriceText(one('min')),
    max: readPriceText(one('max')),
    lowest: one('lowest') === '1',
    discounted: one('discounted') === '1',
    watched: oneOf('watched', WATCHED) ?? '',
    sort: oneOf('sort', CHANGE_SORTS) ?? 'newest',
  };
}

export const changesAddress = (choice: Partial<ChangeChoice>, category = '', number = 1) =>
  writeAddress('/changes', choice, ALL_CHANGES, category, number);

const COMPARE: Record<ChangeOrder, (a: ItemChange, b: ItemChange) => number> = {
  newest: () => 0,
  oldest: (a, b) => a.at - b.at,
  drop: (a, b) => a.to / a.from - b.to / b.from,
  rise: (a, b) => b.to / b.from - a.to / a.from,
  low: (a, b) => a.to - b.to,
  high: (a, b) => b.to - a.to,
};

// The changes that match, in the chosen order, and the newest first among equals.
export function chooseChanges(items: ItemChange[], c: ChangeChoice, now = Date.now()): ItemChange[] {
  const brands = new Set(c.brands);
  const wanted = fold(c.text).split(' ').filter(Boolean);
  const unwanted = fold(c.not).split(' ').filter(Boolean);
  return items.filter(x => {
    if (brands.size && !brands.has(x.brand)) return false;
    if (c.change === 'down' && x.to > x.from) return false;
    if (c.change === 'up' && x.to < x.from) return false;
    if (!isRecent(x.at, c.within, now)) return false;
    if (c.from || c.to) {
      const day = dayOf(x.at);
      if ((c.from && day < c.from) || (c.to && day > c.to)) return false;
    }
    if (changePercent(x) < c.by) return false;
    if (x.to < (c.min ?? 0) || x.to > (c.max ?? Infinity)) return false;
    if (c.lowest && !x.lowest) return false;
    if (c.discounted && (x.ended || x.type === 'regular')) return false;
    if (c.watched && x.watched !== (c.watched === 'only')) return false;
    if (!wanted.length && !unwanted.length) return true;
    const words = fold(`${x.brand} ${x.name}`);
    return wanted.every(w => words.includes(w)) && !unwanted.some(w => words.includes(w));
  }).sort((a, b) => COMPARE[c.sort](a, b) || b.at - a.at);
}
