import * as deals from './deals.ts';
import { lastChange, isLowest } from './price-changes.ts';
import { readPriceText } from './sync-data.ts';
import type { PricePoint } from './watchlist.ts';

// Filters for the watchlist and the deals. They live in the page address, so a search can
// be bookmarked and needs no script.

export const SORTS = ['price', 'high', 'discount', 'saved', 'fell', 'changed', 'new', 'seen', 'name'] as const;
export type Order = (typeof SORTS)[number];
export const CHANGES = ['down', 'up', 'any'] as const;
export const WATCHED = ['only', 'hide'] as const;
export const DISCOUNTS = [10, 20, 30, 40, 50, 60, 70, 80];
export const DAYS = [1, 3, 7, 14, 30];

export interface Choice {
  text: string;
  not: string; // words that must not appear
  brands: string[];
  type: string;
  sort: Order;
  off: number; // lowest discount, in percent
  min: number | null; // current price
  max: number | null;
  wasMin: number | null; // original price
  wasMax: number | null;
  save: number | null; // least money saved
  change: '' | (typeof CHANGES)[number]; // the latest price change
  within: number; // days since that change; 0 for any time
  lowest: boolean; // now at the lowest price seen
  added: number; // days since first seen
  seen: number; // days since last seen
  watched: '' | (typeof WATCHED)[number];
  alerts: boolean;
}

export const ANYTHING: Choice = {
  text: '', not: '', brands: [], type: '', sort: 'price', off: 0, min: null, max: null, wasMin: null, wasMax: null,
  save: null, change: '', within: 0, lowest: false, added: 0, seen: 0, watched: '', alerts: false,
};

export interface Listed {
  id: string;
  name: string;
  brand: string;
  type: deals.DealType | null;
  list: number | null;
  sale: number;
  discount: number;
  history: PricePoint[];
  addedAt: number;
  seenAt: number;
}

export type Params = Record<string, string | string[] | undefined>;

const PAGE_SIZE = 50;
const DAY = 86_400_000;

export const isRecent = (t: number, days: number, now: number) => !days || now - t <= days * DAY;

// One page of a long list. An unusable page number gives the nearest page there is.
export function pageOf<T>(items: T[], value: string | string[] | undefined) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(value)) || 1));
  return { shown: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), page, pages };
}

function readAll(params: Params, key: string): string[] {
  const value = params[key] ?? [];
  return (Array.isArray(value) ? value : [value]).slice(0, 100).map(v => v.slice(0, 300));
}
export const readOne = (params: Params, key: string) => readAll(params, key)[0] ?? '';
export const readList = (params: Params, key: string) => [...new Set(readAll(params, key).filter(Boolean))];

// The chosen category, such as men/clothing/pants. Empty for all of them.
export const readCategory = (params: Params) => readOne(params, 'category');

// Reads the filters from the page address. Anything unusable counts as not set.
export function readChoice(params: Params): Choice {
  const one = (key: string) => readOne(params, key);
  const oneOf = <T extends string | number>(key: string, allowed: readonly T[]) => allowed.find(v => String(v) === one(key));
  const price = (key: string) => readPriceText(one(key));
  return {
    text: one('text').trim(),
    not: one('not').trim(),
    brands: readList(params, 'brand'),
    type: oneOf('type', ['sale', 'special', 'regular']) ?? '',
    sort: oneOf('sort', SORTS) ?? 'price',
    off: oneOf('off', DISCOUNTS) ?? 0,
    min: price('min'),
    max: price('max'),
    wasMin: price('wasMin'),
    wasMax: price('wasMax'),
    save: price('save'),
    change: oneOf('change', CHANGES) ?? '',
    within: oneOf('within', DAYS) ?? 0,
    lowest: one('lowest') === '1',
    added: oneOf('added', DAYS) ?? 0,
    seen: oneOf('seen', DAYS) ?? 0,
    watched: oneOf('watched', WATCHED) ?? '',
    alerts: one('alerts') === '1',
  };
}

// The page address for a choice. Leaves out everything that is not set.
export const addressOf = (page: string, choice: Partial<Choice>, category = '', number = 1) =>
  writeAddress(page, choice, ANYTHING, category, number);

export function writeAddress<T extends { brands: string[] }>(
  page: string, choice: Partial<T>, defaults: T, category: string, number: number,
): string {
  const query = new URLSearchParams();
  if (category) query.set('category', category);
  for (const key of Object.keys(defaults) as (keyof T & string)[]) {
    const value = choice[key];
    if (key === 'brands') choice.brands?.forEach(b => query.append('brand', b));
    else if (value && value !== defaults[key]) query.set(key, value === true ? '1' : String(value));
  }
  if (number > 1) query.set('page', String(number));
  return query.size ? `${page}?${query}` : page;
}

const fall = (x: Listed) => {
  const change = lastChange(x.history);
  return change ? change.from - change.to : 0;
};
const COMPARE: Partial<Record<Order, (a: Listed, b: Listed) => number>> = {
  high: (a, b) => b.sale - a.sale,
  fell: (a, b) => fall(b) - fall(a),
  changed: (a, b) => (lastChange(b.history)?.at ?? 0) - (lastChange(a.history)?.at ?? 0),
  new: (a, b) => b.addedAt - a.addedAt,
  seen: (a, b) => b.seenAt - a.seenAt,
};

// The items that match, in the chosen order. "watched" holds the ids on the watchlist.
export function choose<T extends Listed>(items: T[], c: Choice, watched: ReadonlySet<string> = new Set(), now = Date.now()): T[] {
  const brands = new Set(c.brands);
  const unwanted = deals.fold(c.not).split(' ').filter(Boolean);
  const recent = (t: number, days: number) => isRecent(t, days, now);
  const matches = (x: T) => {
    const was = x.list ?? x.sale; // items without a discount sell at their original price
    if (brands.size && !brands.has(x.brand)) return false;
    if (x.discount < c.off) return false;
    if (x.sale < (c.min ?? 0) || x.sale > (c.max ?? Infinity)) return false;
    if (was < (c.wasMin ?? 0) || was > (c.wasMax ?? Infinity)) return false;
    if (was - x.sale < (c.save ?? 0)) return false;
    if (!recent(x.addedAt, c.added) || !recent(x.seenAt, c.seen)) return false;
    if (c.watched && watched.has(x.id) !== (c.watched === 'only')) return false;
    if (c.lowest && !isLowest(x)) return false;
    if (c.change || c.within) {
      const change = lastChange(x.history);
      if (!change || !recent(change.at, c.within)) return false;
      if (c.change === 'down' && change.to > change.from) return false;
      if (c.change === 'up' && change.to < change.from) return false;
    }
    if (!unwanted.length) return true;
    const words = deals.fold(`${x.brand} ${x.name}`);
    return !unwanted.some(w => words.includes(w));
  };
  const order = c.sort === 'discount' || c.sort === 'saved' || c.sort === 'name' ? c.sort : 'price';
  const found = deals.findDeals(items.filter(matches), { text: c.text, type: c.type, sort: order });
  const compare = COMPARE[c.sort];
  return compare ? found.sort(compare) : found;
}
