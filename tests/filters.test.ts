import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressOf, ANYTHING, choose, readChoice, type Choice, type Listed } from '../src/lib/filters.ts';
import { isLowest, priceChanges } from '../src/lib/price-changes.ts';

const DAY = 86_400_000;
const NOW = 1000 * DAY;
const item = (id: string, change: Partial<Listed> = {}): Listed => ({
  id, name: 'Wool coat', brand: 'Maple', type: 'sale', list: 100, sale: 60, discount: 40,
  history: [{ t: NOW - 20 * DAY, p: 60 }], addedAt: NOW - 20 * DAY, seenAt: NOW - DAY, ...change,
});
const items = [
  item('fell', { sale: 50, discount: 50, history: [{ t: NOW - 20 * DAY, p: 60 }, { t: NOW - 2 * DAY, p: 50 }] }),
  item('rose', { sale: 80, discount: 20, history: [{ t: NOW - 20 * DAY, p: 70 }, { t: NOW - 10 * DAY, p: 80 }] }),
  item('new', { brand: 'Cedar', name: 'Écharpe', addedAt: NOW - DAY, sale: 20, list: 30, discount: 33, type: 'special' }),
  item('old', { seenAt: NOW - 8 * DAY, sale: 61, list: 400, discount: 85 }),
];
const find = (choice: Partial<Choice>, watched: string[] = []) =>
  choose(items, { ...ANYTHING, ...choice }, new Set(watched), NOW).map(x => x.id);

test('each filter keeps the right items', () => {
  const cases: [Partial<Choice>, string[]][] = [
    [{}, ['new', 'fell', 'old', 'rose']],
    [{ text: 'echarpe' }, ['new']], [{ not: 'ECHARPE x' }, ['fell', 'old', 'rose']], [{ not: 'maple' }, ['new']],
    [{ brands: ['Cedar'] }, ['new']], [{ brands: ['Cedar', 'Maple'] }, ['new', 'fell', 'old', 'rose']],
    [{ type: 'special' }, ['new']], [{ off: 50 }, ['fell', 'old']],
    [{ min: 50, max: 61 }, ['fell', 'old']], [{ wasMin: 100, wasMax: 100 }, ['fell', 'rose']], [{ save: 300 }, ['old']],
    [{ change: 'down' }, ['fell']], [{ change: 'up' }, ['rose']], [{ change: 'any' }, ['fell', 'rose']],
    [{ change: 'any', within: 3 }, ['fell']], [{ within: 14 }, ['fell', 'rose']], [{ lowest: true }, ['fell']],
    [{ added: 3 }, ['new']], [{ seen: 7 }, ['new', 'fell', 'rose']],
  ];
  for (const [choice, ids] of cases) assert.deepEqual(find(choice), ids, JSON.stringify(choice));
  assert.deepEqual(find({ watched: 'only' }, ['old']), ['old']);
  assert.deepEqual(find({ watched: 'hide' }, ['old']), ['new', 'fell', 'rose']);
});

test('each order', () => {
  assert.equal(find({ sort: 'high' })[0], 'rose');
  assert.equal(find({ sort: 'discount' })[0], 'old');
  assert.equal(find({ sort: 'saved' })[0], 'old');
  assert.deepEqual([find({ sort: 'fell' })[0], find({ sort: 'fell' }).at(-1)], ['fell', 'rose']);
  assert.deepEqual(find({ sort: 'changed' }).slice(0, 2), ['fell', 'rose']);
  assert.equal(find({ sort: 'new' })[0], 'new');
  assert.equal(find({ sort: 'seen' }).at(-1), 'old');
});

test('the address holds the whole choice and nothing else', () => {
  assert.deepEqual(readChoice({}), ANYTHING);
  assert.equal(addressOf('/deals', ANYTHING), '/deals');
  const full: Choice = {
    text: 'a & b', not: 'c', brands: ['X', 'Y & Z'], type: 'sale', sort: 'fell', off: 30, min: 5, max: 10.5, wasMin: 20, wasMax: 90,
    save: 7, change: 'down', within: 7, lowest: true, added: 3, seen: 1, watched: 'hide', alerts: true,
  };
  const url = new URL(addressOf('/deals', full, 'men/clothing', 2), 'https://x.example');
  const params = Object.fromEntries([...url.searchParams.keys()].map(k => [k, url.searchParams.getAll(k)]));
  assert.deepEqual(readChoice(params), full);
  assert.deepEqual([params.category, params.page], [['men/clothing'], ['2']]);
});

test('ignores unusable values', () => {
  const bad = readChoice({ sort: 'constructor', type: 'x', off: '-5', min: 'abc', max: '1e9', change: 'x', within: '2', lowest: 'yes', brand: ['', ''], watched: 'x', text: ['a', 'b'] });
  assert.deepEqual(bad, { ...ANYTHING, text: 'a' });
});

test('finds changes in a price history', () => {
  const history = [{ t: 1, p: 60 }, { t: 2, p: 50 }, { t: 3, p: 50 }, { t: 4, p: 70 }];
  assert.deepEqual(priceChanges(history), [{ at: 2, from: 60, to: 50 }, { at: 4, from: 50, to: 70 }]);
  assert.equal(isLowest({ sale: 70, history }), false);
  assert.equal(isLowest({ sale: 50, history: history.slice(0, 2) }), true);
  assert.equal(isLowest({ sale: 60, history: history.slice(0, 1) }), false);
});
