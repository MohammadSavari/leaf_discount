import 'server-only';
import sample from '@/data/sample-data.json';
import { requireUser } from './session';
import { storeOrigin } from './store';
import { readExport, type Watchlist } from './watchlist';

// The only place pages get data from. It serves the sample file until people
// can import or sync; then it must load the signed-in person's data.
// Set SAMPLE_DATA=empty to see the pages without any data.
export async function loadWatchlist(): Promise<Watchlist> {
  await requireUser();
  return process.env.SAMPLE_DATA === 'empty' ? { items: [], skipped: 0 } : readExport(sample, storeOrigin());
}
