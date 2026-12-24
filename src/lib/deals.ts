// Discount, alert, filter and link rules. The browser extension uses the same
// ones, so change them in both projects or neither. tests/deals.test.ts compares them.
export type DealType = 'regular' | 'sale' | 'special';
export type Sort = 'price' | 'discount' | 'saved' | 'name';

export interface Filters {
  text?: string;
  brand?: string;
  type?: string;
  sort?: Sort;
}

interface Product {
  name: string;
  brand: string;
  type?: DealType | null;
  list: number | null;
  sale: number;
  discount: number;
}

export const clean = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();

export const money = (n: number) => '$' + n.toFixed(2);

export const discount = (list: number | null, sale: number) =>
  list && sale && list > sale ? Math.round((1 - sale / list) * 100) : 0;

export const productId = (href: string) => /--(\d+-\d+)/.exec(href)?.[1] ?? '';

// The full address if it belongs to the store, otherwise an empty string.
export function safeHref(href: string, origin: string): string {
  try {
    const u = new URL(href, origin);
    return u.origin === origin ? u.href : '';
  } catch {
    return '';
  }
}

export function watchAlert(w: { target: number | null; sale: number; addedSale: number }) {
  if (w.target) return w.sale <= w.target ? 'target' : null;
  return w.sale < w.addedSale ? 'dropped' : null;
}

export const fold = (s: string) => clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const saved = (p: Product) => (p.list ? p.list - p.sale : 0);

const COMPARE: Record<Sort, (a: Product, b: Product) => number> = {
  price: (a, b) => a.sale - b.sale || b.discount - a.discount,
  discount: (a, b) => b.discount - a.discount || a.sale - b.sale,
  saved: (a, b) => saved(b) - saved(a) || a.sale - b.sale,
  name: (a, b) => a.name.localeCompare(b.name),
};

export function findDeals<T extends Product>(items: T[], f: Filters): T[] {
  const words = fold(f.text ?? '').split(' ').filter(Boolean);
  return items
    .filter(p => {
      if (f.brand && p.brand !== f.brand) return false;
      if (f.type && p.type !== f.type) return false;
      const haystack = fold(`${p.brand} ${p.name}`);
      return words.every(w => haystack.includes(w));
    })
    .sort(COMPARE[f.sort ?? 'price']);
}
