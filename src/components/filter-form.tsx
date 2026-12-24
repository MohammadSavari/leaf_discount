import Link from 'next/link';
import type { DealType } from '@/lib/deals';
import { addressOf, ANYTHING, CHANGES, DAYS, DISCOUNTS, SORTS, WATCHED, type Choice } from '@/lib/filters';
import { text } from '@/lib/text';

type Page = '/' | '/deals';

// Ready-made searches. Each replaces the other filters but stays in the category.
const IDEAS: [string, Partial<Choice>][] = [
  [text.ideas.half, { off: 50, sort: 'discount' }],
  [text.ideas.dropped, { change: 'down', within: 7, sort: 'fell' }],
  [text.ideas.lowest, { lowest: true, sort: 'discount' }],
  [text.ideas.new, { added: 3, sort: 'new' }],
  [text.ideas.cheap, { max: 25 }],
  [text.ideas.save, { save: 100, sort: 'saved' }],
];

// What is set now, each with the choice that remains without it.
function active(c: Choice): [string, Choice][] {
  const without = (change: Partial<Choice>) => ({ ...c, ...change });
  const t = text.filter;
  const all: [unknown, string, Partial<Choice>][] = [
    [c.text, `“${c.text}”`, { text: '' }],
    [c.not, t.without(c.not), { not: '' }],
    ...c.brands.map(b => [b, b, { brands: c.brands.filter(x => x !== b) }] as [string, string, Partial<Choice>]),
    [c.type, text.types[c.type as DealType], { type: '' }],
    [c.off, t.atLeastOff(c.off), { off: 0 }],
    [c.min, `${text.price} ≥ $${c.min}`, { min: null }],
    [c.max, `${text.price} ≤ $${c.max}`, { max: null }],
    [c.wasMin, `${text.was} ≥ $${c.wasMin}`, { wasMin: null }],
    [c.wasMax, `${text.was} ≤ $${c.wasMax}`, { wasMax: null }],
    [c.save, t.saveAtLeast(c.save ?? 0), { save: null }],
    [c.change, t.changes[c.change || 'any'], { change: '' }],
    [c.within, `${t.changed}: ${t.days(c.within)}`, { within: 0 }],
    [c.lowest, t.lowest, { lowest: false }],
    [c.added, `${t.added}: ${t.days(c.added)}`, { added: 0 }],
    [c.seen, `${text.lastSeen}: ${t.days(c.seen)}`, { seen: 0 }],
    [c.watched, t.watched[c.watched || 'only'], { watched: '' }],
    [c.alerts, t.alerts, { alerts: false }],
  ];
  return all.filter(([set]) => set).map(([, label, change]) => [label, without(change)]);
}

function Pick<T extends string | number>({ name, label, value, any, options }: {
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

const Money = ({ name, label, value }: { name: string; label: string; value: number | null }) => (
  <label>
    {label}
    <input name={name} inputMode="decimal" defaultValue={value ?? ''} maxLength={12} />
  </label>
);

const Tick = ({ name, label, on, value = '1' }: { name: string; label: string; on: boolean; value?: string }) => (
  <label className="tick"><input type="checkbox" name={name} value={value} defaultChecked={on} /> {label}</label>
);

// An ordinary form that puts the filters in the page address, so it needs no script.
export function FilterForm({ page, category, choice: c, brands, types }: {
  page: Page;
  category: string;
  choice: Choice;
  brands: [string, number][]; // each brand and its number of items
  types: DealType[];
}) {
  const t = text.filter;
  const set = active(c);
  const days = DAYS.map(d => [d, t.days(d)] as const);
  return (
    <>
      <nav className="chips" aria-label={t.ideas}>
        {IDEAS.map(([label, idea]) => <Link key={label} className="chip" href={addressOf(page, idea, category)}>{label}</Link>)}
      </nav>
      <details className="card filters">
        <summary>{text.filters}{set.length > 0 && ` (${set.length})`}</summary>
        {/* The key gives the fields their new values after following a link. */}
        <form action={page} key={addressOf(page, c, category)}>
          {category && <input type="hidden" name="category" value={category} />}
          <label className="wide">
            {text.search}
            <input type="search" name="text" defaultValue={c.text} maxLength={300} />
          </label>
          <Pick name="sort" label={text.sort} value={c.sort} options={SORTS.map(s => [s, text.sorts[s]] as const)} />
          <Pick name="off" label={t.off} value={c.off || ''} any={t.anyOff} options={DISCOUNTS.map(d => [d, `${d}%`] as const)} />
          <Money name="min" label={t.min} value={c.min} />
          <Money name="max" label={t.max} value={c.max} />
          {brands.length > 0 && (
            <details className="wide">
              <summary>{text.brand}{c.brands.length > 0 && ` (${c.brands.length})`}</summary>
              <div className="ticks">
                {brands.map(([b, n]) => <Tick key={b} name="brand" value={b} label={`${b} (${n})`} on={c.brands.includes(b)} />)}
              </div>
            </details>
          )}
          <fieldset className="wide">
            <legend>{t.changed}</legend>
            <Pick name="change" label={t.direction} value={c.change} any={t.anyChange} options={CHANGES.map(x => [x, t.changes[x]] as const)} />
            <Pick name="within" label={t.when} value={c.within || ''} any={t.anyTime} options={days} />
            <Tick name="lowest" label={t.lowest} on={c.lowest} />
          </fieldset>
          <fieldset className="wide">
            <legend>{t.more}</legend>
            <Pick name="type" label={text.type} value={c.type} any={text.anyType} options={types.map(x => [x, text.types[x]] as const)} />
            <Money name="save" label={t.save} value={c.save} />
            <Money name="wasMin" label={t.wasMin} value={c.wasMin} />
            <Money name="wasMax" label={t.wasMax} value={c.wasMax} />
            <Pick name="added" label={t.added} value={c.added || ''} any={t.anyTime} options={days} />
            <Pick name="seen" label={text.lastSeen} value={c.seen || ''} any={t.anyTime} options={days} />
            <label className="wide">
              {t.not}
              <input name="not" defaultValue={c.not} maxLength={300} />
            </label>
            {page === '/deals' && (
              <Pick name="watched" label={text.watchlist} value={c.watched} any={t.anyWatched} options={WATCHED.map(x => [x, t.watched[x]] as const)} />
            )}
            {page === '/' && <Tick name="alerts" label={t.alerts} on={c.alerts} />}
          </fieldset>
          <button className="button primary" type="submit">{text.apply}</button>
          <Link className="button" href={addressOf(page, ANYTHING, category)}>{text.clear}</Link>
        </form>
      </details>
      {set.length > 0 && (
        <ul className="chips" aria-label={t.active}>
          {set.map(([label, rest]) => (
            <li key={label}>
              <Link className="chip on" href={addressOf(page, rest, category)}>
                {label} <span aria-hidden="true">✕</span><span className="visually-hidden"> ({text.remove})</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
