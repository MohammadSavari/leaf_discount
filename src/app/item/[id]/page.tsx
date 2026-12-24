import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Picture } from '@/components/picture';
import { PriceChart } from '@/components/price-chart';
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

function change(from: number | undefined, to: number) {
  if (from === undefined) return text.firstSeen;
  const amount = deals.money(Math.abs(to - from));
  return to < from ? text.down(amount) : text.up(amount);
}

export default async function ItemPage({ params }: PageProps<'/item/[id]'>) {
  const { watch: w, picture } = await findWatch(params);
  const start = w.history[0];

  return (
    <>
      <p><Link className="back" href="/">← {text.back}</Link></p>

      <section className="card">
        {picture && <Picture src={picture} />}
        {w.brand && <p className="brand">{w.brand}</p>}
        <h1>{w.name}</h1>
        <Price watch={w} large />
        <AlertBadge watch={w} />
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

      <section className="card">
        <h2>{text.history}</h2>
        {!start ? <p>{text.noHistory}</p> : (
          <>
            <PriceChart
              history={w.history}
              seenAt={w.seenAt}
              target={w.target}
              startLabel={formatDate(start.t)}
              endLabel={formatDate(Math.max(w.seenAt, w.history.at(-1)?.t ?? 0))}
            />
            <table>
              <caption>{text.changes}</caption>
              <thead>
                <tr><th scope="col">{text.date}</th><th scope="col">{text.price}</th><th scope="col">{text.change}</th></tr>
              </thead>
              <tbody>
                {w.history.map((h, i) => (
                  <tr key={i}>
                    <td>{formatDate(h.t)}</td>
                    <td>{deals.money(h.p)}</td>
                    <td>{change(w.history[i - 1]?.p, h.p)}</td>
                  </tr>
                )).reverse()}
              </tbody>
            </table>
            <p className="muted">{text.historyNote}</p>
          </>
        )}
      </section>
    </>
  );
}
