import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { applyMigrations } from '../db/migrations.mts';
import { pageOf } from '../src/lib/filters.ts';
import { checkDeals, listDeals, missingDealPictures, saveDeals } from '../src/lib/found-deals.ts';
import { InvalidData } from '../src/lib/sync-data.ts';
import * as sync from '../src/lib/sync.ts';
import { memoryDatabase } from './memory.ts';

const ORIGIN = 'https://www.example.com';
const DAY = 86_400_000;
const NOW = Date.now();
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0]);
const deal = (id: string, change: object = {}) => ({
  id, name: `Coat ${id}`, brand: 'Maple', href: `${ORIGIN}/en/coat--${id}?x=1`, image: `https://pictures.example/${id}.jpg`,
  type: 'sale', list: 100, sale: 60, seenAt: NOW - DAY, ...change,
});

const db = memoryDatabase();
await applyMigrations(db);
let a = '';
let b = '';
beforeEach(async () => {
  await db.query('truncate users cascade');
  const { rows } = await db.query("insert into users (email) values ('a@example.com'), ('b@example.com') returning id::text");
  [a, b] = rows.map(r => String(r.id)) as [string, string];
});
const save = (user: string, body: object) => saveDeals(db, user, checkDeals(body, ORIGIN));
const ids = async (user: string) => (await listDeals(db, user)).map(d => d.id).sort();

test('deals are saved, updated and belong to one person', async () => {
  await save(a, { deals: [deal('1-1'), deal('2-2')] });
  await save(a, { deals: [deal('1-1', { sale: 49.95, seenAt: NOW - 1000, image: '' })] });
  assert.deepEqual(await ids(a), ['1-1', '2-2']);
  assert.deepEqual(await ids(b), []);
  const first = (await listDeals(db, a)).find(d => d.id === '1-1')!;
  assert.deepEqual([first.sale, first.list, first.discount, first.seenAt, first.type], [49.95, 100, 50, NOW - 1000, 'sale']);
  assert.equal((await missingDealPictures(db, a))[0]?.image, 'https://pictures.example/1-1.jpg');
});

test('an older sighting changes nothing', async () => {
  await save(a, { deals: [deal('1-1', { seenAt: NOW - 1000 })] });
  await save(a, { deals: [deal('1-1', { sale: 10, seenAt: NOW - 5000 })] });
  assert.equal((await listDeals(db, a))[0]?.sale, 60);
  await save(a, { ended: [{ id: '1-1', seenAt: NOW - 5000 }] });
  assert.deepEqual(await ids(a), ['1-1']);
});

test('ended and old deals disappear with their pictures', async () => {
  await save(a, { deals: [deal('1-1'), deal('2-2'), deal('3-3', { seenAt: NOW - 31 * DAY })] });
  await save(b, { deals: [deal('1-1')] });
  assert.deepEqual(await ids(a), ['1-1', '2-2']);
  assert.equal(await sync.savePicture(db, a, '1-1', jpeg), true);
  assert.equal(await sync.savePicture(db, a, '3-3', jpeg), false);
  await save(a, { ended: [{ id: '1-1', seenAt: NOW }] });
  assert.deepEqual(await ids(a), ['2-2']);
  assert.equal(await sync.readPicture(db, a, '1-1'), null);
  assert.deepEqual(await ids(b), ['1-1']);
});

test('a wrong clock cannot keep a deal forever', async () => {
  await save(a, { deals: [deal('1-1', { seenAt: 8e15 })] });
  assert.ok((await listDeals(db, a))[0]!.seenAt <= Date.now() + 1000);
});

test('a picture stays while its item is watched or a deal', async () => {
  const watch = { ...deal('1-1'), addedSale: 60, lowest: 60, target: null, addedAt: 1, history: [{ t: 1, p: 60 }] };
  const data = (...watches: object[]) => ({ version: 1, watches, settings: {}, profile: {} }) as never;
  await sync.saveData(db, a, 0, data(watch));
  await save(a, { deals: [deal('1-1')] });
  await sync.savePicture(db, a, '1-1', jpeg);
  await save(a, { ended: [{ id: '1-1', seenAt: NOW }] });
  assert.ok(await sync.readPicture(db, a, '1-1'));
  await save(a, { deals: [deal('1-1')] });
  await sync.saveData(db, a, 1, data());
  assert.ok(await sync.readPicture(db, a, '1-1'));
  await save(a, { ended: [{ id: '1-1', seenAt: NOW }] });
  assert.equal(await sync.readPicture(db, a, '1-1'), null);
});

test('asks for a few pictures at a time, the biggest discounts first', async () => {
  await save(a, { deals: Array.from({ length: 40 }, (_, i) => deal(`1-${i + 1}`, { sale: 90 - i })) });
  const missing = await missingDealPictures(db, a);
  assert.deepEqual([missing.length, missing[0]?.id], [30, '1-40']);
  await sync.savePicture(db, a, '1-40', jpeg);
  await save(a, { no_picture: ['1-39'] });
  assert.equal((await missingDealPictures(db, a))[0]?.id, '1-38');
});

test('refuses the whole batch when one deal is wrong, and names it', () => {
  const wrong: object[] = [
    { name: 5 }, { href: 'https://evil.example/a--1-1' }, { image: 5 }, { type: 'regular' }, { type: undefined },
    { sale: 0 }, { sale: '60' }, { list: 60 }, { list: null }, { seenAt: 'x' },
  ];
  for (const change of wrong) {
    assert.throws(() => checkDeals({ deals: [deal('2-2'), deal('1-1', change)] }, ORIGIN),
      (e: InvalidData) => e instanceof InvalidData && e.item === '1-1' && e.message === `Invalid ${Object.keys(change)[0]}`, JSON.stringify(change));
  }
  assert.throws(() => checkDeals({ deals: [deal('1-1')], ended: [{ id: '1-1', seenAt: 1 }] }, ORIGIN), /twice/);
  assert.throws(() => checkDeals({ deals: [deal('1-1', { name: '\u0000' })] }, ORIGIN), /character/);
  for (const bad of [null, [], { deals: {} }, { deals: Array(1001).fill(deal('1-1')) }]) {
    assert.throws(() => checkDeals(bad, ORIGIN), InvalidData);
  }
});

test('splits long lists into pages', () => {
  const items = Array.from({ length: 101 }, (_, i) => i);
  assert.deepEqual([pageOf(items, '3').shown, pageOf(items, '3').pages], [[100], 3]);
  for (const [value, page] of [[undefined, 1], ['x', 1], ['-4', 1], ['99', 3], ['Infinity', 3]] as const) assert.equal(pageOf(items, value).page, page);
  assert.deepEqual(pageOf([], '1'), { shown: [], page: 1, pages: 1 });
});
