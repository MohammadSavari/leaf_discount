import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryNav } from '@/components/category-nav';
import { ChangeCard } from '@/components/change-card';
import { ChangeFilters } from '@/components/change-filters';
import { Pager } from '@/components/pager';
import { Tabs } from '@/components/tabs';
import { browse, countBrands } from '@/lib/categories';
import { changesAddress, chooseChanges, readChangeChoice } from '@/lib/change-filters';
import { loadChanges } from '@/lib/data';
import { pageOf, readCategory } from '@/lib/filters';
import { formatDate } from '@/lib/format';
import { text } from '@/lib/text';

export const metadata: Metadata = { title: text.priceChanges };

// Every price change of the last 180 days, for deals and watched items alike.
export default async function ChangesPage({ searchParams }: PageProps<'/changes'>) {
  const [{ items, pictures }, params] = await Promise.all([loadChanges(), searchParams]);
  const choice = readChangeChoice(params);
  const category = readCategory(params);
  const { found: inCategory, inside, way } = browse(items, category);
  const found = chooseChanges(inCategory, choice);
  const { shown, page, pages } = pageOf(found, params.page);
  // Days are only useful as headings when the list is in order of time.
  const byDay = choice.sort === 'newest' || choice.sort === 'oldest';
  const days = new Map<string, typeof shown>();
  for (const c of shown) {
    const day = byDay ? formatDate(c.at) : text.changeSorts[choice.sort];
    const list = days.get(day);
    if (list) list.push(c);
    else days.set(day, [c]);
  }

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
          <CategoryNav address={c => changesAddress({ ...choice, brands: [] }, c)} way={way} inside={inside} />
          <ChangeFilters category={category} choice={choice} brands={countBrands(inCategory)} />
          <p className="muted" role="status">
            {found.length === items.length ? text.changeCount(items.length) : text.changesShown(found.length, items.length)}
          </p>
          {found.length === 0 && (
            <section className="card message">
              <h2>{text.noChangeMatches}</h2>
              <p>{text.noMatch}</p>
              <Link className="button" href="/changes">{text.clear}</Link>
            </section>
          )}
          {[...days].map(([day, list]) => (
            <section key={day} className="day">
              <h2>{day}</h2>
              <ul className="watches">
                {list.map(c => <li key={`${c.id}-${c.at}`}><ChangeCard change={c} picture={pictures.get(c.id)} /></li>)}
              </ul>
            </section>
          ))}
          <Pager page={page} pages={pages} address={n => changesAddress(choice, category, n)} />
        </>
      )}
    </>
  );
}
