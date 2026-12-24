import Link from 'next/link';
import { text } from '@/lib/text';

export function Pager({ page, pages, address }: { page: number; pages: number; address: (page: number) => string }) {
  if (pages < 2) return null;
  return (
    <nav className="pager" aria-label={text.pages}>
      {page > 1 && <Link className="button" href={address(page - 1)}>← {text.previous}</Link>}
      <span>{text.pageOf(page, pages)}</span>
      {page < pages && <Link className="button" href={address(page + 1)}>{text.next} →</Link>}
    </nav>
  );
}
