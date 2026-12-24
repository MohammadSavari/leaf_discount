import Link from 'next/link';
import type { Category } from '@/lib/categories';
import { addressOf, type Choice } from '@/lib/filters';
import { text } from '@/lib/text';

// Links to the categories inside the chosen one. The other filters stay, except the
// brands, because the next category may not have them.
export function CategoryNav({ page, choice, way, inside }: {
  page: '/' | '/deals' | '/changes';
  choice: Partial<Choice>;
  way: { path: string; name: string }[];
  inside: Category[];
}) {
  if (!way.length && !inside.length) return null;
  const address = (category: string) => addressOf(page, { ...choice, brands: [] }, category);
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
        <ul className="chips">
          {inside.map(c => (
            <li key={c.path}><Link className="chip" href={address(c.path)}>{c.name} <span className="muted">{c.count}</span></Link></li>
          ))}
        </ul>
      )}
    </nav>
  );
}
