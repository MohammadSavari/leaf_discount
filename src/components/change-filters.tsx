import Link from 'next/link';
import { ALL_CHANGES, CHANGE_SORTS, changesAddress, SIZES, type ChangeChoice } from '@/lib/change-filters';
import { WATCHED } from '@/lib/filters';
import { formatDay } from '@/lib/format';
import { text } from '@/lib/text';
import { ActiveFilters, Brands, Money, Pick, Tick } from './filter-fields';

const PERIODS = [0, 1, 7, 30];

// What is set now, each with the choice that remains without it. The direction and the
// ready-made periods have their own buttons.
function active(c: ChangeChoice): [string, Partial<ChangeChoice>][] {
  const t = text.filter;
  const all: [unknown, string, Partial<ChangeChoice>][] = [
    [c.text, `“${c.text}”`, { text: '' }],
    [c.not, t.without(c.not), { not: '' }],
    ...c.brands.map(b => [b, b, { brands: c.brands.filter(x => x !== b) }] as [string, string, Partial<ChangeChoice>]),
    [c.from, `${t.from}: ${c.from && formatDay(c.from)}`, { from: '' }],
    [c.to, `${t.to}: ${c.to && formatDay(c.to)}`, { to: '' }],
    [c.by, t.atLeastBy(c.by), { by: 0 }],
    [c.min, `${t.newPrice} ≥ $${c.min}`, { min: null }],
    [c.max, `${t.newPrice} ≤ $${c.max}`, { max: null }],
    [c.lowest, t.lowestNow, { lowest: false }],
    [c.discounted, t.discounted, { discounted: false }],
    [c.watched, t.watched[c.watched || 'only'], { watched: '' }],
  ];
  return all.filter(([set]) => set).map(([, label, change]) => [label, change]);
}

// Works without a script, like FilterForm.
export function ChangeFilters({ category, choice: c, brands }: {
  category: string;
  choice: ChangeChoice;
  brands: [string, number][]; // each brand and its number of changes
}) {
  const t = text.filter;
  const address = (change: Partial<ChangeChoice>) => changesAddress({ ...c, ...change }, category);
  const chip = (label: string, on: boolean, change: Partial<ChangeChoice>) => (
    <Link key={label} className={on ? 'chip on' : 'chip'} aria-current={on ? 'true' : undefined} href={address(change)}>{label}</Link>
  );
  const set = active(c);
  return (
    <>
      <nav className="chips" aria-label={t.period}>
        {PERIODS.map(d => chip(d ? t.days(d) : t.anyTime, c.within === d && !c.from && !c.to, { within: d, from: '', to: '' }))}
      </nav>
      <nav className="chips" aria-label={t.kind}>
        {chip(t.changes.any, !c.change, { change: '' })}
        {chip(t.changes.down, c.change === 'down', { change: 'down' })}
        {chip(t.changes.up, c.change === 'up', { change: 'up' })}
      </nav>
      <details className="card filters">
        <summary>{text.filters}{set.length > 0 && ` (${set.length})`}</summary>
        {/* The key gives the fields their new values after following a link. */}
        <form action="/changes" key={address({})}>
          {category && <input type="hidden" name="category" value={category} />}
          {c.change && <input type="hidden" name="change" value={c.change} />}
          {c.within > 0 && <input type="hidden" name="within" value={c.within} />}
          <label className="wide">
            {text.search}
            <input type="search" name="text" defaultValue={c.text} maxLength={300} />
          </label>
          <label>{t.from}<input type="date" name="from" defaultValue={c.from} /></label>
          <label>{t.to}<input type="date" name="to" defaultValue={c.to} /></label>
          <Pick name="sort" label={text.sort} value={c.sort} options={CHANGE_SORTS.map(s => [s, text.changeSorts[s]] as const)} />
          <Pick name="by" label={t.by} value={c.by || ''} any={t.anyBy} options={SIZES.map(n => [n, `${n}%`] as const)} />
          <Money name="min" label={t.newMin} value={c.min} />
          <Money name="max" label={t.newMax} value={c.max} />
          <Brands brands={brands} chosen={c.brands} />
          <fieldset className="wide">
            <legend>{t.more}</legend>
            <Pick name="watched" label={text.watchlist} value={c.watched} any={t.anyWatched} options={WATCHED.map(x => [x, t.watched[x]] as const)} />
            <label>
              {t.not}
              <input name="not" defaultValue={c.not} maxLength={300} />
            </label>
            <Tick name="lowest" label={t.lowestNow} on={c.lowest} />
            <Tick name="discounted" label={t.discounted} on={c.discounted} />
          </fieldset>
          <button className="button primary" type="submit">{text.apply}</button>
          <Link className="button" href={changesAddress(ALL_CHANGES, category)}>{text.clear}</Link>
        </form>
      </details>
      <ActiveFilters filters={set.map(([label, change]) => [label, address(change)])} />
    </>
  );
}
