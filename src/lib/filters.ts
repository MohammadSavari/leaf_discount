import type { Filters, Sort } from './deals.ts';

export const SORTS: Sort[] = ['price', 'discount', 'saved', 'name'];

type Params = Record<string, string | string[] | undefined>;

const PAGE_SIZE = 50;

// One page of a long list. An unusable page number gives the nearest page there is.
export function pageOf<T>(items: T[], value: string | string[] | undefined) {
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.floor(Number(value)) || 1));
  return { shown: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), page, pages };
}

function readOne(params: Params, key: string): string {
  const value = params[key];
  return ((Array.isArray(value) ? value[0] : value) ?? '').slice(0, 300);
}

// The chosen category, such as men/clothing/pants. Empty for all of them.
export const readCategory = (params: Params) => readOne(params, 'category');

// Reads the filters from the page address.
export function readFilters(params: Params): Required<Filters> {
  const one = (key: string) => readOne(params, key);
  return {
    text: one('text'),
    brand: one('brand'),
    type: one('type'),
    sort: SORTS.find(s => s === one('sort')) ?? 'price',
  };
}
