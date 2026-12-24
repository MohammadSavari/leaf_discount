import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { priceAt, priceScale, stepPath } from '../src/lib/chart.ts';
import * as deals from '../src/lib/deals.ts';
import { readFilters } from '../src/lib/filters.ts';
import { formatAgo } from '../src/lib/format.ts';
import { readExport } from '../src/lib/watchlist.ts';

const sample = JSON.parse(readFileSync(new URL('../src/data/sample-data.json', import.meta.url), 'utf8'));
const good = sample.items[0];
const origin = 'https://www.example.com';
const read = (...items: unknown[]) => readExport({ version: 1, items }, origin);
const only = (changes: object) => read({ ...good, ...changes }).items[0];

test('reads the sample data with the shared discount and alert rules', () => {
  const { items, skipped } = readExport(sample, origin);
  assert.equal(skipped, 0);
  assert.deepEqual(items.map(w => w.discount), [21, 49, 0]);
  assert.deepEqual(items.map(w => deals.watchAlert(w)), [null, 'target', null]);
  assert.deepEqual(items[0]?.history, good.history);
  assert.equal(items[0]?.href, origin + good.href);
  assert.deepEqual(readExport(sample, '').items.map(w => w.href), ['', '', '']);
});

test('rejects files that are not an export', () => {
  for (const bad of [null, [], 'x', {}, { version: 2, items: [] }, { version: 1, items: {} }]) {
    assert.throws(() => readExport(bad, origin));
  }
});

test('skips entries with an unreadable id, price or date instead of guessing', () => {
  const bad = [
    null, 'x', { ...good, id: '../x' }, { ...good, id: 5 }, { ...good, sale: null }, { ...good, sale: '69.95' },
    { ...good, sale: -1 }, { ...good, sale: Infinity }, { ...good, lowest: 0 }, { ...good, addedSale: NaN },
    { ...good, seenAt: 9e15 }, { ...good, addedAt: 'today' },
  ];
  assert.deepEqual(read(...bad), { items: [], skipped: bad.length });
  assert.equal(read(good, good).skipped, 1);
});

test('keeps only links to the same product at the store', () => {
  const path = `/en/coat--${good.id}`;
  for (const href of ['javascript:alert(1)', '', 5, `http://www.example.com${path}`, `https://example.com${path}`,
    `https://www.example.com.evil.example${path}`, 'https://www.example.com/en/coat--1-2', 'https://www.example.com/en']) {
    assert.equal(only({ href })?.href, '', String(href));
  }
});

test('cleans optional fields', () => {
  const w = only({ name: ' ', brand: 5, type: 'x', list: 10, target: -1, history: [{ t: 2, p: 5 }, { t: 1, p: 9 }, { t: 3, p: 'x' }, null] });
  assert.deepEqual([w?.name, w?.brand, w?.type, w?.list, w?.target], ['Unnamed product', '', null, null, null]);
  assert.deepEqual(w?.history, [{ t: 1, p: 9 }, { t: 2, p: 5 }]);
  assert.equal(only({ name: 'x'.repeat(1000) })?.name.length, 300);
});

test('reads filters from the address', () => {
  assert.deepEqual(readFilters({}), { text: '', brand: '', type: '', sort: 'price' });
  assert.deepEqual(readFilters({ text: ['a', 'b'], sort: 'constructor' }), { text: 'a', brand: '', type: '', sort: 'price' });
  assert.equal(readFilters({ sort: 'name' }).sort, 'name');
});

test('draws price history as steps', () => {
  const history = [{ t: 0, p: 9 }, { t: 5, p: 4 }];
  const same = (n: number) => n;
  assert.equal(stepPath(history, 8, same, same), 'M0.0 9.0H5.0V4.0H8.0');
  assert.deepEqual([0, 4, 5, 8].map(t => priceAt(history, t)), [9, 9, 4, 4]);
});

test('price axis covers every value with a few round labels', () => {
  for (const values of [[139], [62.95, 89, 65], [99.95, 195], [0.5], [5, 100000], [99.99, 100]]) {
    const { min, max, ticks } = priceScale(values);
    assert.ok(min >= 0 && min <= Math.min(...values) && max >= Math.max(...values) && max > min, String(values));
    assert.ok(ticks.length >= 3 && ticks.length <= 6, `${values}: ${ticks}`);
  }
});

test('describes how long ago a price was seen', () => {
  const hour = 3_600_000;
  assert.equal(formatAgo(10, 20), 'just now');
  assert.equal(formatAgo(20, 10), 'just now');
  assert.equal(formatAgo(0, 3 * hour), '3 hours ago');
  assert.equal(formatAgo(0, 24 * hour), 'yesterday');
  assert.equal(formatAgo(0, 90 * 24 * hour), '3 months ago');
});
