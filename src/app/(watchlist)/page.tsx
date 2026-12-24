import Link from 'next/link';
import { CategoryNav } from '@/components/category-nav';
import { FilterForm } from '@/components/filter-form';
import { Tabs } from '@/components/tabs';
import { WatchCard } from '@/components/watch-card';
import { browse, countBrands } from '@/lib/categories';
import { loadWatchlist } from '@/lib/data';
import * as deals from '@/lib/deals';
import { addressOf, choose, readCategory, readChoice } from '@/lib/filters';
import { text } from '@/lib/text';

export default async function WatchlistPage({ searchParams }: PageProps<'/'>) {
  const [{ items, skipped, pictures }, params] = await Promise.all([loadWatchlist(), searchParams]);
  const choice = readChoice(params);
  const category = readCategory(params);
  const { found, inside, way } = browse(items, category);
  const shown = choose(found, choice).filter(w => !choice.alerts || deals.watchAlert(w));
  const alerts = items.filter(w => deals.watchAlert(w)).length;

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
          <CategoryNav address={c => addressOf('/', { ...choice, brands: [] }, c)} way={way} inside={inside} />
          <FilterForm page="/" category={category} choice={choice} brands={countBrands(found)} types={['sale', 'special', 'regular']} />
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
