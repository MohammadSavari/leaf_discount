import Link from 'next/link';
import type { FoundDeal } from '@/lib/found-deals';
import { text } from '@/lib/text';
import { Picture } from './picture';
import { LastSeen, Price } from './price';
import { LatestChange } from './price-change';

export function DealCard({ deal: d, picture, watched }: { deal: FoundDeal; picture?: string; watched: boolean }) {
  return (
    <article className="card watch">
      <Picture src={picture} />
      <div>
        {d.brand && <p className="brand">{d.brand}</p>}
        <h2><Link href={`/deals/${d.id}`}>{d.name}</Link></h2>
        <Price watch={d} />
        <LatestChange item={d} />
        {watched && <p className="tag">★ {text.onWatchlist}</p>}
        <LastSeen at={d.seenAt} />
        {d.href && (
          <a className="store" href={d.href} target="_blank" rel="noopener noreferrer">
            {text.view}<span className="visually-hidden">: {d.name}</span> ↗
          </a>
        )}
      </div>
    </article>
  );
}
