import Link from 'next/link';
import type { Watch } from '@/lib/watchlist';
import { AlertBadge, LastSeen, Price } from './price';

export function WatchCard({ watch: w }: { watch: Watch }) {
  return (
    <article className="card watch">
      {w.brand && <p className="brand">{w.brand}</p>}
      <h2><Link href={`/item/${w.id}`}>{w.name}</Link></h2>
      <Price watch={w} />
      <AlertBadge watch={w} />
      <LastSeen at={w.seenAt} />
    </article>
  );
}
