import Link from 'next/link';
import { CategoryNav } from '@/components/category-nav';
import { FilterForm } from '@/components/filter-form';
import { Tabs } from '@/components/tabs';
import { WatchCard } from '@/components/watch-card';
import { browse } from '@/lib/categories';
import { loadWatchlist } from '@/lib/data';
import * as deals from '@/lib/deals';
import { readCategory, readFilters } from '@/lib/filters';
import { text } from '@/lib/text';

export default async function WatchlistPage({ searchParams }: PageProps<'/'>) {
  const [{ items, skipped, pictures }, params] = await Promise.all([loadWatchlist(), searchParams]);
  const filters = readFilters(params);
  const category = readCategory(params);
  const { found, inside, way } = browse(items, category);
  const shown = deals.findDeals(found, filters);
  const alerts = items.filter(w => deals.watchAlert(w)).length;
  const brands = [...new Set(found.map(w => w.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  return (
    <>
      <Tabs current="/" />
      <h1>{text.watchlist}</h1>
      {skipped > 0 && <p className="notice">{text.skipped(skipped)}</p>}
      {items.length === 0 ? (
        <section className="card message">
          <h2>{text.emptyTitle}</h2>
          <p>{text.empty}</p>
          <Link className="button primary" href="/settings">{text.connectExtension}</Link>
        </section>
      ) : (
        <>
          <p className="muted">
            {shown.length === items.length ? text.items(items.length) : text.shown(shown.length, items.length)}
            {alerts > 0 && ` · ${text.alerts(alerts)}`}
          </p>
          <CategoryNav action="/" filters={filters} way={way} inside={inside} />
          <FilterForm action="/" category={category} filters={filters} brands={brands} types={['sale', 'special', 'regular']} />
          {shown.length === 0 ? (
            <section className="card message">
              <h2>{text.noMatchTitle}</h2>
              <p>{text.noMatch}</p>
              <Link className="button" href="/">{text.clear}</Link>
            </section>
          ) : (
            <ul className="watches">
              {shown.map(w => <li key={w.id}><WatchCard watch={w} picture={pictures.get(w.id)} /></li>)}
            </ul>
          )}
        </>
      )}
    </>
  );
}
