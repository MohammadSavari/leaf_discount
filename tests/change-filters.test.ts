import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALL_CHANGES, changesAddress, chooseChanges, readChangeChoice, type ChangeChoice, type ItemChange } from '../src/lib/change-filters.ts';
import { dayOf, formatDay } from '../src/lib/format.ts';

const DAY = 86_400_000;
const NOW = Date.parse('2026-12-24T17:00:00Z');
const change = (id: string, more: Partial<ItemChange>): ItemChange => ({
  id, name: 'Wool coat', brand: 'Maple', href: '', type: 'sale', at: NOW, from: 100, to: 50, sale: 50, seenAt: NOW,
  watched: false, ended: false, lowest: false, ...more,
});
const items = [
  change('half', { at: Date.parse('2026-12-24T04:30:00Z'), lowest: true }), // still December 23 in Toronto
  change('rose', { at: NOW - 5 * DAY, from: 50, to: 60, brand: 'Cedar', name: 'Écharpe', watched: true }),
  change('small', { at: NOW - 40 * DAY, from: 100, to: 96, ended: true }),
];
const find = (choice: Partial<ChangeChoice>) => chooseChanges(items, { ...ALL_CHANGES, ...choice }, NOW).map(c => c.id);

test('each filter keeps the right changes', () => {
  const cases: [Partial<ChangeChoice>, string[]][] = [
    [{}, ['half', 'rose', 'small']], [{ text: 'echarpe CEDAR' }, ['rose']], [{ not: 'echarpe' }, ['half', 'small']],
    [{ brands: ['Maple'] }, ['half', 'small']], [{ change: 'down' }, ['half', 'small']], [{ change: 'up' }, ['rose']],
    [{ within: 1 }, ['half']], [{ within: 7 }, ['half', 'rose']],
    [{ from: '2026-12-23', to: '2026-12-23' }, ['half']], [{ from: '2026-12-24' }, []], [{ to: '2026-12-19' }, ['rose', 'small']],
    [{ by: 5 }, ['half', 'rose']], [{ by: 50 }, ['half']], [{ min: 60 }, ['rose', 'small']], [{ max: 60 }, ['half', 'rose']],
    [{ lowest: true }, ['half']], [{ discounted: true }, ['half', 'rose']],
    [{ watched: 'only' }, ['rose']], [{ watched: 'hide' }, ['half', 'small']],
    [{ sort: 'oldest' }, ['small', 'rose', 'half']], [{ sort: 'drop' }, ['half', 'small', 'rose']],
    [{ sort: 'rise' }, ['rose', 'small', 'half']], [{ sort: 'low' }, ['half', 'rose', 'small']], [{ sort: 'high' }, ['small', 'rose', 'half']],
  ];
  for (const [choice, ids] of cases) assert.deepEqual(find(choice), ids, JSON.stringify(choice));
});

test('the address holds the whole choice and nothing else', () => {
  assert.equal(changesAddress(ALL_CHANGES), '/changes');
  const full: ChangeChoice = {
    text: 'a & b', not: 'c', brands: ['X', 'Y & Z'], change: 'down', within: 0, from: '2026-12-01', to: '2026-12-24', by: 20,
    min: 5, max: 10.5, lowest: true, discounted: true, watched: 'hide', sort: 'drop',
  };
  const read = (choice: Partial<ChangeChoice>) => {
    const { searchParams: p } = new URL(changesAddress(choice, 'men/clothing', 2), 'https://x.example');
    return Object.fromEntries([...p.keys()].map(k => [k, p.getAll(k)]));
  };
  assert.deepEqual(readChangeChoice(read(full)), full);
  assert.deepEqual([read(full).category, read(full).page], [['men/clothing'], ['2']]);
  assert.equal(readChangeChoice(read({ within: 7 })).within, 7);
});

test('ignores unusable values', () => {
  assert.deepEqual(readChangeChoice({ from: '2026-02-30', to: '2026-13-01', sort: 'constructor', by: '3', change: 'any', within: '2', watched: 'x' }), ALL_CHANGES);
  assert.equal(readChangeChoice({ from: "2026-12-01' or 1" }).from, '');
});

test('exact dates replace the period, and are put in order', () => {
  const { from, to, within } = readChangeChoice({ from: '2026-12-24', to: '2026-12-01', within: '7' });
  assert.deepEqual([from, to, within], ['2026-12-01', '2026-12-24', 0]);
});

test('days are those of Toronto', () => {
  assert.equal(dayOf(Date.parse('2026-07-01T03:59:00Z')), '2026-06-30');
  assert.equal(dayOf(Date.parse('2026-07-01T04:00:00Z')), '2026-07-01');
  assert.match(formatDay('2026-12-01'), /Dec.* 1, 2026/);
});
