import 'server-only';
import { cache } from 'react';
import sample from '@/data/sample-data.json';
import type { ItemChange } from './change-filters';
import { db } from './db';
import { findDeal, listChangedDeals, listDeals, type FoundDeal } from './found-deals';
import { isLowest, priceChanges } from './price-changes';
import { requireUser } from './session';
import { storeOrigin } from './store';
import { listPictures, readData } from './sync';
import { readExport, type Watchlist } from './watchlist';

// Set SAMPLE_DATA=1 to show the made-up items instead of the person's own.
export const showsSample = () => process.env.SAMPLE_DATA === '1';

export interface MyWatchlist extends Watchlist {
  saved: number | null; // when the data last changed; null if nothing was ever synced
  pictures: Map<string, string>; // product id to picture address
}

const addresses = (pictures: Map<string, number>) =>
  new Map([...pictures].map(([id, time]) => [id, `/pictures/${id}?v=${time}`]));

// The only place pages get data from. It always loads the signed-in person's data.
export const loadWatchlist = cache(async (): Promise<MyWatchlist> => {
  const user = await requireUser();
  if (showsSample()) return { ...readExport(sample, storeOrigin()), saved: null, pictures: new Map() };
  const [{ data, saved }, pictures] = await Promise.all([readData(db(), user.id), listPictures(db(), user.id)]);
  return {
    ...readExport({ version: 1, items: data.watches }, storeOrigin()),
    saved,
    pictures: addresses(pictures),
  };
});

const sampleDeals = (): FoundDeal[] => readExport(sample, storeOrigin()).items
  .flatMap(w => (w.list !== null && w.type ? [{ ...w, type: w.type, ended: false }] : []));

// The signed-in person's deals, found by the extension while they browsed.
export const loadDeals = cache(async (): Promise<{ items: FoundDeal[]; pictures: Map<string, string> }> => {
  const user = await requireUser();
  if (showsSample()) return { items: sampleDeals(), pictures: new Map() };
  const [items, pictures] = await Promise.all([listDeals(db(), user.id), listPictures(db(), user.id)]);
  return { items, pictures: addresses(pictures) };
});

// One of the signed-in person's deals, even if it has ended.
export const loadDeal = cache(async (id: string): Promise<{ deal: FoundDeal; picture?: string } | null> => {
  const user = await requireUser();
  if (showsSample()) {
    const deal = sampleDeals().find(d => d.id === id);
    return deal ? { deal } : null;
  }
  const [deal, pictures] = await Promise.all([findDeal(db(), user.id, id), listPictures(db(), user.id)]);
  return deal && { deal, picture: addresses(pictures).get(id) };
});

const RECENT = 180 * 86_400_000; // as long as deals are kept

// Price changes of the last 180 days, newest first. An item that is watched and also a
// deal is listed once, with the watchlist's history.
export async function loadChanges(): Promise<{ items: ItemChange[]; pictures: Map<string, string> }> {
  const user = await requireUser();
  const [{ items: watches, pictures }, deals] = await Promise.all([
    loadWatchlist(), showsSample() ? [] : listChangedDeals(db(), user.id),
  ]);
  const watched = new Set(watches.map(w => w.id));
  const since = Date.now() - RECENT;
  const items = [
    ...watches.map(w => ({ ...w, watched: true, ended: false })),
    ...deals.filter(d => !watched.has(d.id)).map(d => ({ ...d, watched: false })),
  ].flatMap(({ id, name, brand, href, type, sale, seenAt, watched, ended, history }) => {
    const lowest = isLowest({ sale, history });
    return priceChanges(history)
      .filter(c => c.at >= since)
      .map(c => ({ id, name, brand, href, type, sale, seenAt, watched, ended, lowest, ...c }));
  });
  return { items: items.sort((a, b) => b.at - a.at), pictures };
}
