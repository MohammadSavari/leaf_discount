import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Picture } from '@/components/picture';
import { LatestChange } from '@/components/price-change';
import { PriceHistory } from '@/components/price-history';
import { AlertBadge, LastSeen, Price } from '@/components/price';
import { TargetForm } from '@/components/target-form';
import { loadWatchlist, showsSample } from '@/lib/data';
import * as deals from '@/lib/deals';
import { formatDate } from '@/lib/format';
import { text } from '@/lib/text';

async function findWatch(params: PageProps<'/item/[id]'>['params']) {
  const [{ id }, { items, pictures }] = await Promise.all([params, loadWatchlist()]);
  const watch = items.find(w => w.id === id) ?? notFound();
  return { watch, picture: pictures.get(id) };
}

export async function generateMetadata({ params }: PageProps<'/item/[id]'>): Promise<Metadata> {
  return { title: (await findWatch(params)).watch.name };
}

export default async function ItemPage({ params }: PageProps<'/item/[id]'>) {
  const { watch: w, picture } = await findWatch(params);

  return (
    <>
      <p><Link className="back" href="/">← {text.back}</Link></p>

      <section className="card">
        {picture && <Picture src={picture} />}
        {w.brand && <p className="brand">{w.brand}</p>}
        <h1>{w.name}</h1>
        <Price watch={w} large />
        <AlertBadge watch={w} />
        <LatestChange item={w} />
        <LastSeen at={w.seenAt} />
        {w.href ? (
          <a className="button primary" href={w.href} target="_blank" rel="noopener noreferrer">{text.view} ↗</a>
        ) : (
          <p className="muted">{text.noLink}</p>
        )}
      </section>

      <dl className="card facts">
        <div>
          <dt>{text.lowest}</dt>
          <dd>{deals.money(w.lowest)}</dd>
        </div>
        <div>
          <dt>{text.target}</dt>
          <dd>
            {w.target === null ? text.noTarget : deals.money(w.target)}
            {w.target !== null && w.sale > w.target && <small>{text.toGo(deals.money(w.sale - w.target))}</small>}
          </dd>
        </div>
        <div>
          <dt>{text.whenAdded}</dt>
          <dd>{deals.money(w.addedSale)}<small>{formatDate(w.addedAt)}</small></dd>
        </div>
      </dl>

      {!showsSample() && <TargetForm id={w.id} target={w.target} />}

      <PriceHistory history={w.history} seenAt={w.seenAt} target={w.target} />
    </>
  );
}
