import * as deals from './deals.ts';

// Checks data sent by the extension. Unlike readExport, which skips what it cannot read,
// this refuses everything if one thing is wrong, so no item disappears without notice.

export interface SyncData {
  version: 1;
  watches: Record<string, unknown>[];
  settings: Record<string, unknown>;
  profile: Record<string, unknown>;
}

export const EMPTY: SyncData = { version: 1, watches: [], settings: {}, profile: {} };

export class InvalidData extends Error {
  item?: string;
  constructor(message: string, item?: string) {
    super(message);
    this.item = item;
  }
}

const MAX_ITEMS = 5000;
const MAX_HISTORY = 100;
const MAX_TEXT = 300;
const MAX_LINK = 2000;
export const MAX_PRICE = 1_000_000;
const MAX_TIME = 8.64e15; // the latest moment a JavaScript date can hold

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
export const isProductId = (v: unknown): v is string => typeof v === 'string' && /^\d{1,20}-\d{1,20}$/.test(v);
export const isPrice = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= MAX_PRICE;
export const isTime = (v: unknown): v is number => typeof v === 'number' && v > 0 && v <= MAX_TIME;
const isText = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
const isMissing = (v: unknown) => v === null || v === undefined;

// What a watched item and a deal have in common. Returns the name of the wrong field, or null.
export function itemProblem(w: Record<string, unknown>, id: string, origin: string): string | null {
  if (!isText(w.name, MAX_TEXT)) return 'name';
  if (!isText(w.brand, MAX_TEXT)) return 'brand';
  if (typeof w.href !== 'string' || w.href.length > MAX_LINK) return 'href';
  if (deals.productId(deals.safeHref(w.href, origin)) !== id) return 'href';
  if (!isMissing(w.image) && !isText(w.image, MAX_LINK)) return 'image';
  return null;
}

function problem(w: Record<string, unknown>, id: string, origin: string): string | null {
  const field = itemProblem(w, id, origin);
  if (field) return field;
  if (!isMissing(w.type) && !['regular', 'sale', 'special'].includes(w.type as string)) return 'type';
  for (const key of ['sale', 'addedSale', 'lowest']) if (!isPrice(w[key])) return key;
  for (const key of ['list', 'target']) if (!isMissing(w[key]) && !isPrice(w[key])) return key;
  for (const key of ['addedAt', 'seenAt']) if (!isTime(w[key])) return key;
  const h = w.history;
  if (!Array.isArray(h) || h.length < 1 || h.length > MAX_HISTORY) return 'history';
  if (!h.every((x, i) => isRecord(x) && isTime(x.t) && isPrice(x.p) && (i === 0 || x.t > h[i - 1].t))) return 'history';
  return null;
}

// Postgres cannot store these characters in JSON.
export const hasBadCharacter = (data: unknown) => /(?<!\\)(?:\\\\)*\\u(?:0000|d[89a-f])/.test(JSON.stringify(data));

export function checkData(data: unknown, origin: string): SyncData {
  if (!isRecord(data) || data.version !== 1 || !Array.isArray(data.watches)
    || !isRecord(data.settings) || !isRecord(data.profile)) {
    throw new InvalidData('The data must have version 1, watches, settings and profile');
  }
  if (data.watches.length > MAX_ITEMS) throw new InvalidData(`More than ${MAX_ITEMS} items`);
  const ids = new Set<string>();
  for (const w of data.watches as unknown[]) {
    if (!isRecord(w) || !isProductId(w.id)) throw new InvalidData('An item has no valid id');
    if (ids.has(w.id)) throw new InvalidData('This item appears twice', w.id);
    ids.add(w.id);
    const field = problem(w, w.id, origin);
    if (field) throw new InvalidData(`Invalid ${field}`, w.id);
  }
  if (hasBadCharacter(data)) {
    throw new InvalidData('The data contains an invalid character');
  }
  return data as unknown as SyncData;
}

// A price typed by a person: "65", "65.50" or "65,50".
export function readPriceText(value: string): number | null {
  const s = value.replace(/[\s$]/g, '').replace(',', '.');
  const n = /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Number(s) : 0;
  return isPrice(n) ? n : null;
}
