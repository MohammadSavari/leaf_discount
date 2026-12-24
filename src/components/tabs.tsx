import Link from 'next/link';
import { text } from '@/lib/text';

const PAGES = [['/', text.watchlist], ['/deals', text.deals], ['/changes', text.priceChanges]] as const;

export function Tabs({ current }: { current: '/' | '/deals' | '/changes' }) {
  return (
    <nav className="tabs" aria-label={text.lists}>
      {PAGES.map(([href, label]) => (
        <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
