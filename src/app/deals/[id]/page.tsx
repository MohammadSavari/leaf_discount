import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Picture } from '@/components/picture';
import { LastSeen, Price } from '@/components/price';
import { LatestChange } from '@/components/price-change';
import { PriceHistory } from '@/components/price-history';
import { loadDeal } from '@/lib/data';
import * as rules from '@/lib/deals';
import { formatDate } from '@/lib/format';
import { text } from '@/lib/text';

const find = async (params: PageProps<'/deals/[id]'>['params']) => (await loadDeal((await params).id)) ?? notFound();

export async function generateMetadata({ params }: PageProps<'/deals/[id]'>): Promise<Metadata> {
  return { title: (await find(params)).deal.name };
}

export default async function DealPage({ params }: PageProps<'/deals/[id]'>) {
  const { deal: d, picture } = await find(params);
  const prices = d.history.map(h => h.p);

  return (
    <>
      <p><Link className="back" href="/deals">← {text.backToDeals}</Link></p>

      <section className="card">
        {picture && <Picture src={picture} />}
        {d.brand && <p className="brand">{d.brand}</p>}
        <h1>{d.name}</h1>
        <Price watch={d.ended ? { ...d, type: null } : d} large />
        {d.ended && <p className="notice">{text.ended}</p>}
        <LatestChange item={d} />
        <LastSeen at={d.seenAt} />
        {d.href ? (
          <a className="button primary" href={d.href} target="_blank" rel="noopener noreferrer">{text.view} ↗</a>
        ) : (
          <p className="muted">{text.noLink}</p>
        )}
      </section>

      <dl className="card facts">
        <div>
          <dt>{text.lowest}</dt>
          <dd>{rules.money(Math.min(...prices))}</dd>
        </div>
        <div>
          <dt>{text.highest}</dt>
          <dd>{rules.money(Math.max(...prices))}</dd>
        </div>
        <div>
          <dt>{text.firstSeen}</dt>
          <dd>{formatDate(d.addedAt)}</dd>
        </div>
      </dl>

      <PriceHistory history={d.history} seenAt={d.seenAt} target={null} />
    </>
  );
}
