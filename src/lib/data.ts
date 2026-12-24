import 'server-only';
import { cache } from 'react';
import sample from '@/data/sample-data.json';
import { db } from './db';
import { listDeals, type FoundDeal } from './found-deals';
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

// The signed-in person's deals, found by the extension while they browsed.
export const loadDeals = cache(async (): Promise<{ items: FoundDeal[]; pictures: Map<string, string> }> => {
  const user = await requireUser();
  if (showsSample()) {
    const items = readExport(sample, storeOrigin()).items
      .flatMap(w => (w.list !== null && w.type ? [{ ...w, list: w.list, type: w.type }] : []));
    return { items, pictures: new Map() };
  }
  const [items, pictures] = await Promise.all([listDeals(db(), user.id), listPictures(db(), user.id)]);
  return { items, pictures: addresses(pictures) };
});
