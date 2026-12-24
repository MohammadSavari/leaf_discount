import type { Filters, Sort } from './deals.ts';

export const SORTS: Sort[] = ['price', 'discount', 'saved', 'name'];

type Params = Record<string, string | string[] | undefined>;

// Reads the watchlist filters from the page address.
export function readFilters(params: Params): Required<Filters> {
  const one = (key: string) => {
    const value = params[key];
    return ((Array.isArray(value) ? value[0] : value) ?? '').slice(0, 300);
  };
  return {
    text: one('text'),
    brand: one('brand'),
    type: one('type'),
    sort: SORTS.find(s => s === one('sort')) ?? 'price',
  };
}
