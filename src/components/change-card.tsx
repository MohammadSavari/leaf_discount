import Link from 'next/link';
import type { ItemChange } from '@/lib/change-filters';
import * as deals from '@/lib/deals';
import { formatAgo, formatDateTime, formatMoment } from '@/lib/format';
import { text } from '@/lib/text';
import { Picture } from './picture';
import { LastSeen } from './price';
import { ChangeText } from './price-change';

export function ChangeCard({ change: c, picture }: { change: ItemChange; picture?: string }) {
  return (
    <article className="card watch small">
      <Picture src={picture} />
      <div>
        {c.brand && <p className="brand">{c.brand}</p>}
        <h3><Link href={c.watched ? `/item/${c.id}` : `/deals/${c.id}`}>{c.name}</Link></h3>
        <p className="price">
          <s><span className="visually-hidden">{text.before} </span>{deals.money(c.from)}</s>
          <span aria-hidden="true">→</span>
          <strong><span className="visually-hidden">{text.after} </span>{deals.money(c.to)}</strong>
          <ChangeText change={c} />
        </p>
        <p className="when">
          {text.changed} <time dateTime={new Date(c.at).toISOString()} title={formatDateTime(c.at)}>{formatMoment(c.at)}</time>
          {' · '}{formatAgo(c.at)}
        </p>
        {c.sale !== c.to && <p>{text.nowAt(deals.money(c.sale))}</p>}
        {c.type === 'special' && !c.ended && <p className="tag">{text.types.special}</p>}
        {c.lowest && <p className="tag good">{text.filter.lowestNow}</p>}
        {c.watched && <p className="tag">★ {text.onWatchlist}</p>}
        {c.ended && <p className="muted">{text.ended}</p>}
        <LastSeen at={c.seenAt} />
      </div>
    </article>
  );
}
