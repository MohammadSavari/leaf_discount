import type { Metadata } from 'next';
import Link from 'next/link';
import { CategoryNav } from '@/components/category-nav';
import { DealCard } from '@/components/deal-card';
import { FilterForm } from '@/components/filter-form';
import { Tabs } from '@/components/tabs';
import { browse } from '@/lib/categories';
import { loadDeals } from '@/lib/data';
import * as rules from '@/lib/deals';
import { pageOf, readCategory, readFilters } from '@/lib/filters';
import { text } from '@/lib/text';

export const metadata: Metadata = { title: text.deals };

export default async function DealsPage({ searchParams }: PageProps<'/deals'>) {
  const [{ items, pictures }, params] = await Promise.all([loadDeals(), searchParams]);
  const filters = readFilters(params);
  const category = readCategory(params);
  const { found: inCategory, inside, way } = browse(items, category);
  const found = rules.findDeals(inCategory, filters);
  const { shown, page, pages } = pageOf(found, params.page);
  const brands = [...new Set(inCategory.map(d => d.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const address = (n: number) => `/deals?${new URLSearchParams({ ...filters, category, page: String(n) })}`;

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
          <p className="muted">{found.length === items.length ? text.items(items.length) : text.shown(found.length, items.length)}</p>
          <p className="muted">{text.dealsNote}</p>
          <CategoryNav action="/deals" filters={filters} way={way} inside={inside} />
          <FilterForm action="/deals" category={category} filters={filters} brands={brands} types={['sale', 'special']} />
          {found.length === 0 ? (
            <section className="card message">
              <h2>{text.noMatchTitle}</h2>
              <p>{text.noMatch}</p>
              <Link className="button" href="/deals">{text.clear}</Link>
            </section>
          ) : (
            <ul className="watches">
              {shown.map(d => <li key={d.id}><DealCard deal={d} picture={pictures.get(d.id)} /></li>)}
            </ul>
          )}
          {pages > 1 && (
            <nav className="pager" aria-label={text.pages}>
              {page > 1 && <Link className="button" href={address(page - 1)}>← {text.previous}</Link>}
              <span>{text.pageOf(page, pages)}</span>
              {page < pages && <Link className="button" href={address(page + 1)}>{text.next} →</Link>}
            </nav>
          )}
        </>
      )}
    </>
  );
}
