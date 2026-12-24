import * as deals from './deals.ts';

export interface PricePoint {
  t: number;
  p: number;
}

export interface Watch {
  id: string;
  name: string;
  brand: string;
  href: string; // empty when the link was not a link to this product at the store
  type: deals.DealType | null; // null on old items that never had one
  list: number | null;
  sale: number;
  addedSale: number;
  lowest: number;
  target: number | null;
  addedAt: number;
  seenAt: number;
  history: PricePoint[];
  discount: number;
}

export interface Watchlist {
  items: Watch[];
  skipped: number; // entries left out because they could not be read
}

const MAX_ITEMS = 5000;
const MAX_HISTORY = 100;
const MAX_TEXT = 300;
const MAX_PRICE = 1_000_000;
const MAX_TIME = 8.64e15; // the latest moment a JavaScript date can hold

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isPrice = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= MAX_PRICE;
const isTime = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= MAX_TIME;
const isType = (v: unknown): v is deals.DealType => v === 'regular' || v === 'sale' || v === 'special';
const text = (v: unknown) => (typeof v === 'string' ? deals.clean(v).slice(0, MAX_TEXT) : '');

function productLink(value: unknown, id: string, origin: string): string {
  if (typeof value !== 'string') return '';
  const href = deals.safeHref(value, origin);
  return deals.productId(href) === id ? href : '';
}

function readWatch(v: unknown, origin: string): Watch | null {
  if (!isRecord(v)) return null;
  const { id, sale, addedSale, lowest, addedAt, seenAt } = v;
  if (typeof id !== 'string' || !/^\d{1,20}-\d{1,20}$/.test(id)) return null;
  // A price or date we cannot read means the entry is unknown. Never guess it.
  if (!isPrice(sale) || !isPrice(addedSale) || !isPrice(lowest)) return null;
  if (!isTime(addedAt) || !isTime(seenAt)) return null;

  const list = isPrice(v.list) && v.list > sale ? v.list : null;
  const history = (Array.isArray(v.history) ? v.history : [])
    .filter((h): h is PricePoint => isRecord(h) && isTime(h.t) && isPrice(h.p))
    .map(({ t, p }) => ({ t, p }))
    .sort((a, b) => a.t - b.t)
    .slice(-MAX_HISTORY);

  return {
    id, sale, addedSale, lowest, addedAt, seenAt, list, history,
    name: text(v.name) || 'Unnamed product',
    brand: text(v.brand),
    href: productLink(v.href, id, origin),
    type: isType(v.type) ? v.type : null,
    target: isPrice(v.target) ? v.target : null,
    discount: deals.discount(list, sale),
  };
}

// Reads an exported file. Everything in it is untrusted, and only links to the
// store's origin are kept. With no origin, no links are.
export function readExport(data: unknown, origin: string): Watchlist {
  if (!isRecord(data) || data.version !== 1 || !Array.isArray(data.items)) {
    throw new Error('Not a version 1 watchlist export');
  }
  if (data.items.length > MAX_ITEMS) throw new Error('Too many items in the watchlist export');
  const byId = new Map<string, Watch>();
  for (const entry of data.items) {
    const watch = readWatch(entry, origin);
    if (watch && !byId.has(watch.id)) byId.set(watch.id, watch);
  }
  return { items: [...byId.values()], skipped: data.items.length - byId.size };
}
