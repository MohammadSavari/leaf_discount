import type { Filters } from '@/lib/deals';
import { SORTS } from '@/lib/filters';
import { text } from '@/lib/text';

// An ordinary form that puts the filters in the page address, so it needs no script.
export function FilterForm({ filters: f, brands }: { filters: Required<Filters>; brands: string[] }) {
  const active = Boolean(f.text || f.brand || f.type || f.sort !== 'price');
  return (
    <details className="card filters" open={active}>
      <summary>{text.filters}</summary>
      <form action="/">
        <label className="wide">
          {text.search}
          <input type="search" name="text" defaultValue={f.text} maxLength={300} />
        </label>
        <label>
          {text.brand}
          <select name="brand" defaultValue={f.brand}>
            <option value="">{text.anyBrand}</option>
            {brands.map(b => <option key={b}>{b}</option>)}
          </select>
        </label>
        <label>
          {text.type}
          <select name="type" defaultValue={f.type}>
            <option value="">{text.anyType}</option>
            {Object.entries(text.types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="wide">
          {text.sort}
          <select name="sort" defaultValue={f.sort}>
            {SORTS.map(s => <option key={s} value={s}>{text.sorts[s]}</option>)}
          </select>
        </label>
        <button className="button primary" type="submit">{text.apply}</button>
        {/* A full page load, so the fields go back to their defaults too. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a className="button" href="/">{text.clear}</a>
      </form>
    </details>
  );
}
