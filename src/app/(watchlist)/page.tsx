import Link from 'next/link';
import { FilterForm } from '@/components/filter-form';
import { WatchCard } from '@/components/watch-card';
import { loadWatchlist } from '@/lib/data';
import * as deals from '@/lib/deals';
import { readFilters } from '@/lib/filters';
import { text } from '@/lib/text';

export default async function WatchlistPage({ searchParams }: PageProps<'/'>) {
  const [{ items, skipped, pictures }, params] = await Promise.all([loadWatchlist(), searchParams]);
  const filters = readFilters(params);
  const shown = deals.findDeals(items, filters);
  const alerts = items.filter(w => deals.watchAlert(w)).length;
  const brands = [...new Set(items.map(w => w.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));

  return (
    <>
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
          <FilterForm filters={filters} brands={brands} />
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
