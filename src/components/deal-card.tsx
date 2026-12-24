import type { FoundDeal } from '@/lib/found-deals';
import { text } from '@/lib/text';
import { Picture } from './picture';
import { LastSeen, Price } from './price';

export function DealCard({ deal: d, picture }: { deal: FoundDeal; picture?: string }) {
  return (
    <article className="card watch">
      <Picture src={picture} />
      <div>
        {d.brand && <p className="brand">{d.brand}</p>}
        <h2>
          {d.href ? (
            <a href={d.href} target="_blank" rel="noopener noreferrer">
              {d.name}<span className="visually-hidden"> ({text.view})</span>
            </a>
          ) : d.name}
        </h2>
        <Price watch={d} />
        <LastSeen at={d.seenAt} />
      </div>
    </article>
  );
}
