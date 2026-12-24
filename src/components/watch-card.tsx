import Link from 'next/link';
import type { Watch } from '@/lib/watchlist';
import { Picture } from './picture';
import { AlertBadge, LastSeen, Price } from './price';
import { LatestChange } from './price-change';

export function WatchCard({ watch: w, picture }: { watch: Watch; picture?: string }) {
  return (
    <article className="card watch">
      <Picture src={picture} />
      <div>
        {w.brand && <p className="brand">{w.brand}</p>}
        <h2><Link href={`/item/${w.id}`}>{w.name}</Link></h2>
        <Price watch={w} />
        <AlertBadge watch={w} />
        <LatestChange item={w} />
        <LastSeen at={w.seenAt} />
      </div>
    </article>
  );
}
