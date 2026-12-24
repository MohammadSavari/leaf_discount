import Link from 'next/link';
import { text } from '@/lib/text';

// The parts that the filter forms share.

export function Pick<T extends string | number>({ name, label, value, any, options }: {
  name: string; label: string; value: T | ''; any?: string; options: (readonly [T, string])[];
}) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={value || ''}>
        {any && <option value="">{any}</option>}
        {options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
      </select>
    </label>
  );
}

export const Money = ({ name, label, value }: { name: string; label: string; value: number | null }) => (
  <label>
    {label}
    <input name={name} inputMode="decimal" defaultValue={value ?? ''} maxLength={12} />
  </label>
);

export const Tick = ({ name, label, on, value = '1' }: { name: string; label: string; on: boolean; value?: string }) => (
  <label className="tick"><input type="checkbox" name={name} value={value} defaultChecked={on} /> {label}</label>
);

export function Brands({ brands, chosen }: { brands: [string, number][]; chosen: string[] }) {
  if (!brands.length) return null;
  return (
    <details className="wide">
      <summary>{text.brand}{chosen.length > 0 && ` (${chosen.length})`}</summary>
      <div className="ticks">
        {brands.map(([b, n]) => <Tick key={b} name="brand" value={b} label={`${b} (${n})`} on={chosen.includes(b)} />)}
      </div>
    </details>
  );
}

// What is set now, each with the address that remains without it.
export function ActiveFilters({ filters }: { filters: [string, string][] }) {
  if (!filters.length) return null;
  return (
    <ul className="chips" aria-label={text.filter.active}>
      {filters.map(([label, address]) => (
        <li key={label}>
          <Link className="chip on" href={address}>
            {label} <span aria-hidden="true">✕</span><span className="visually-hidden"> ({text.remove})</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
