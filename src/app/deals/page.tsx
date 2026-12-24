import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryNav } from '@/components/category-nav';
import { DealCard } from '@/components/deal-card';
import { FilterForm } from '@/components/filter-form';
import { Pager } from '@/components/pager';
import { Tabs } from '@/components/tabs';
import { browse, countBrands } from '@/lib/categories';
import { loadDeals, loadWatchlist } from '@/lib/data';
import { addressOf, choose, pageOf, readCategory, readChoice } from '@/lib/filters';
import { text } from '@/lib/text';

export const metadata: Metadata = { title: text.deals };

export default async function DealsPage({ searchParams }: PageProps<'/deals'>) {
  const [{ items, pictures }, watchlist, params] = await Promise.all([loadDeals(), loadWatchlist(), searchParams]);
  const choice = readChoice(params);
  const category = readCategory(params);
  const watched = new Set(watchlist.items.map(w => w.id));
  const { found: inCategory, inside, way } = browse(items, category);
  const found = choose(inCategory, choice, watched);
  const { shown, page, pages } = pageOf(found, params.page);

  return (
    <>
      <Tabs current="/deals" />
      <h1>{text.deals}</h1>
      {items.length === 0 ? (
        <section className="card message">
          <h2>{text.noDealsTitle}</h2>
          <p>{text.noDeals}</p>
          <Link className="button primary" href="/settings">{text.connectExtension}</Link>
        </section>
      ) : (
        <>
          <p className="muted">{text.dealsNote}</p>
          <CategoryNav address={c => addressOf('/deals', { ...choice, brands: [] }, c)} way={way} inside={inside} />
          <FilterForm page="/deals" category={category} choice={choice} brands={countBrands(inCategory)} types={['sale', 'special']} />
          <p className="muted" role="status">{found.length === items.length ? text.items(items.length) : text.shown(found.length, items.length)}</p>
          {found.length === 0 ? (
            <section className="card message">
              <h2>{text.noMatchTitle}</h2>
              <p>{text.noMatch}</p>
              <Link className="button" href="/deals">{text.clear}</Link>
            </section>
          ) : (
            <ul className="watches">
              {shown.map(d => <li key={d.id}><DealCard deal={d} picture={pictures.get(d.id)} watched={watched.has(d.id)} /></li>)}
            </ul>
          )}
          <Pager page={page} pages={pages} address={n => addressOf('/deals', choice, category, n)} />
        </>
      )}
    </>
  );
}
