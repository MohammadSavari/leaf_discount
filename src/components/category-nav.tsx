import Link from 'next/link';
import type { Category } from '@/lib/categories';
import type { Filters } from '@/lib/deals';
import { text } from '@/lib/text';

// Links to the categories inside the chosen one. The search, type and order stay; the
// brand does not, because the next category may not have it.
export function CategoryNav({ action, filters: f, way, inside }: {
  action: '/' | '/deals';
  filters: Required<Filters>;
  way: { path: string; name: string }[];
  inside: Category[];
}) {
  if (!way.length && !inside.length) return null;
  const address = (category: string) => {
    const wanted = { category, text: f.text, type: f.type, sort: f.sort === 'price' ? '' : f.sort };
    const query = new URLSearchParams(Object.entries(wanted).filter(([, v]) => v)).toString();
    return query ? `${action}?${query}` : action;
  };
  return (
    <nav className="categories" aria-label={text.categories}>
      {way.length > 0 && (
        <ol>
          <li><Link href={address('')}>{text.allCategories}</Link></li>
          {way.map((c, i) => (
            <li key={c.path}>
              {i === way.length - 1 ? <strong aria-current="true">{c.name}</strong> : <Link href={address(c.path)}>{c.name}</Link>}
            </li>
          ))}
        </ol>
      )}
      {inside.length > 0 && (
        <ul>
          {inside.map(c => (
            <li key={c.path}><Link className="chip" href={address(c.path)}>{c.name} <span className="muted">{c.count}</span></Link></li>
          ))}
        </ul>
      )}
    </nav>
  );
}
