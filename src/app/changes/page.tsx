import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryNav } from '@/components/category-nav';
import { Pager } from '@/components/pager';
import { Picture } from '@/components/picture';
import { ChangeText } from '@/components/price-change';
import { Tabs } from '@/components/tabs';
import { browse } from '@/lib/categories';
import { loadChanges } from '@/lib/data';
import * as rules from '@/lib/deals';
import { addressOf, CHANGES, pageOf, readCategory, readChoice } from '@/lib/filters';
import { formatDate } from '@/lib/format';
import { text } from '@/lib/text';

export const metadata: Metadata = { title: text.priceChanges };

// Every price change of the last 30 days, newest first, for deals and watched items alike.
export default async function ChangesPage({ searchParams }: PageProps<'/changes'>) {
  const [{ items, pictures }, params] = await Promise.all([loadChanges(), searchParams]);
  const { change } = readChoice(params);
  const category = readCategory(params);
  const { found, inside, way } = browse(items, category);
  const wanted = found.filter(c => (change === 'down' ? c.to < c.from : change === 'up' ? c.to > c.from : true));
  const { shown, page, pages } = pageOf(wanted, params.page);
  const days = new Map<string, typeof shown>();
  for (const c of shown) days.set(formatDate(c.at), [...(days.get(formatDate(c.at)) ?? []), c]);

  return (
    <>
      <Tabs current="/changes" />
      <h1>{text.priceChanges}</h1>
      <p className="muted">{text.changesNote}</p>
      {items.length === 0 ? (
        <section className="card message">
          <h2>{text.noChangesTitle}</h2>
          <p>{text.noChanges}</p>
        </section>
      ) : (
        <>
          <CategoryNav page="/changes" choice={{ change }} way={way} inside={inside} />
          <nav className="chips" aria-label={text.filter.direction}>
            {CHANGES.toReversed().map(c => {
              const on = c === (change || 'any');
              return (
                <Link key={c} className={on ? 'chip on' : 'chip'} aria-current={on ? 'true' : undefined}
                  href={addressOf('/changes', { change: c === 'any' ? '' : c }, category)}>{text.filter.changes[c]}</Link>
              );
            })}
          </nav>
          {shown.length === 0 && <p>{text.noMatchTitle}</p>}
          {[...days].map(([day, list]) => (
            <section key={day} className="day">
              <h2>{day}</h2>
              <ul className="watches">
                {list.map(c => (
                  <li key={`${c.id}-${c.at}`}>
                    <article className="card watch small">
                      <Picture src={pictures.get(c.id)} />
                      <div>
                        {c.brand && <p className="brand">{c.brand}</p>}
                        <h3><Link href={c.watched ? `/item/${c.id}` : `/deals/${c.id}`}>{c.name}</Link></h3>
                        <p className="price">
                          <s><span className="visually-hidden">{text.before} </span>{rules.money(c.from)}</s>
                          <span aria-hidden="true">→</span>
                          <strong><span className="visually-hidden">{text.after} </span>{rules.money(c.to)}</strong>
                          <ChangeText change={c} />
                        </p>
                        {c.watched && <p className="tag">★ {text.onWatchlist}</p>}
                        {c.ended && <p className="muted">{text.ended}</p>}
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <Pager page={page} pages={pages} address={n => addressOf('/changes', { change }, category, n)} />
        </>
      )}
    </>
  );
}
