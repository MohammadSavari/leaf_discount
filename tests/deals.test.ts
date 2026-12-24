import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import * as deals from '../src/lib/deals.ts';

const origin = 'https://www.example.com';
const item = (name: string, brand: string, list: number | null, sale: number, type: deals.DealType) =>
  ({ name, brand, list, sale, type, discount: deals.discount(list, sale) });
const items = [
  item('Écharpe laine', 'Brand A', 100, 50, 'sale'),
  item('Coat', 'Marque É', 400, 280, 'special'),
  item('Socks', 'Brand A', null, 10, 'regular'),
];

test('discounts', () => {
  assert.equal(deals.discount(195, 99.95), 49);
  assert.equal(deals.discount(null, 60), 0);
  assert.equal(deals.discount(50, 60), 0);
});

test('product ids and links', () => {
  assert.equal(deals.productId('/en/wool-coat--1234-567890?colour=1'), '1234-567890');
  assert.equal(deals.productId('/en/women--6660'), '');
  assert.equal(deals.safeHref('/a--1-2', origin), `${origin}/a--1-2`);
  assert.equal(deals.safeHref('javascript:alert(1)', origin), '');
  assert.equal(deals.safeHref('https://evil.example/x', origin), '');
  assert.equal(deals.safeHref('/a--1-2', ''), '');
});

test('filters and sorts', () => {
  const names = (f: deals.Filters) => deals.findDeals(items, f).map(p => p.name);
  assert.deepEqual(names({}), ['Socks', 'Écharpe laine', 'Coat']);
  assert.deepEqual(names({ sort: 'saved' }), ['Coat', 'Écharpe laine', 'Socks']);
  assert.deepEqual(names({ sort: 'discount' }), ['Écharpe laine', 'Coat', 'Socks']);
  assert.deepEqual(names({ text: 'brand echarpe' }), ['Écharpe laine']);
  assert.deepEqual(names({ type: 'special' }), ['Coat']);
  assert.deepEqual(names({ brand: 'Brand A', sort: 'name' }), ['Écharpe laine', 'Socks']);
});

test('alerts', () => {
  assert.equal(deals.watchAlert({ target: null, sale: 70, addedSale: 100 }), 'dropped');
  assert.equal(deals.watchAlert({ target: null, sale: 100, addedSale: 100 }), null);
  assert.equal(deals.watchAlert({ target: 60, sale: 70, addedSale: 100 }), null);
  assert.equal(deals.watchAlert({ target: 70, sale: 70, addedSale: 100 }), 'target');
});

// docs/ is not in Git, so this runs only on the owner's computer.
const reference = new URL('../docs/deals.js', import.meta.url);
test('gives the same answers as the extension', { skip: !existsSync(reference) && 'docs/deals.js is not here' }, () => {
  const theirs = createRequire(import.meta.url)('../docs/deals.js');
  for (let sale = 5; sale < 300; sale += 7.45) {
    for (const list of [null, 20, 89, 195, 299.99]) {
      const price = Number(sale.toFixed(2));
      const expected = theirs.readPrice(list && theirs.money(list), theirs.money(price)).discount;
      assert.equal(deals.discount(list, price), expected, `${list} to ${price}`);
      for (const target of [null, 60, price]) {
        const w = { target, sale: price, addedSale: 89 };
        assert.equal(deals.watchAlert(w), theirs.watchAlert(w));
      }
    }
  }
  for (const sort of ['price', 'discount', 'saved', 'name'] as const) {
    for (const text of ['', 'ECHARPE', 'marque', 'brand a']) {
      assert.deepEqual(deals.findDeals(items, { sort, text }), theirs.findDeals(items, { sort, text }));
    }
  }
  assert.equal(deals.productId('/x--12-34?a'), theirs.productId('/x--12-34?a'));
  assert.equal(deals.money(1234.5), theirs.money(1234.5));
});
