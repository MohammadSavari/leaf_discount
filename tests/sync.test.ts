import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { applyMigrations } from '../db/migrations.mts';
import { createSession, findSession } from '../src/lib/accounts.ts';
import * as sync from '../src/lib/sync.ts';
import { checkData, EMPTY, InvalidData, readPriceText, type SyncData } from '../src/lib/sync-data.ts';
import { readExport } from '../src/lib/watchlist.ts';
import { memoryDatabase } from './memory.ts';

const SECRET = 'test-secret';
const ORIGIN = 'https://www.example.com';
const sample = JSON.parse(readFileSync(new URL('../src/data/sample-data.json', import.meta.url), 'utf8')).items;
const data = (...watches: object[]) => ({ version: 1, watches, settings: { a: 1 }, profile: {} }) as unknown as SyncData;
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0, 1, 2]);

const db = memoryDatabase();
await applyMigrations(db);
let a = '';
let b = '';
beforeEach(async () => {
  await db.query('truncate users cascade');
  const { rows } = await db.query("insert into users (email) values ('a@example.com'), ('b@example.com') returning id::text");
  [a, b] = rows.map(r => String(r.id)) as [string, string];
});

test('a connection code connects its owner once', async () => {
  const code = await sync.createConnectCode(db, SECRET, a);
  assert.match(code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.equal(await sync.connect(db, SECRET, 'AAAAA-AAAAA', 'x'), null);
  const token = await sync.connect(db, SECRET, ` ${code.toLowerCase().replace('-', ' ')} `, 'Edge');
  assert.equal((await findSession(db, SECRET, String(token), true))?.id, a);
  assert.equal(await sync.connect(db, SECRET, code, 'Edge'), null);
});

test('an expired or replaced connection code is refused', async () => {
  const old = await sync.createConnectCode(db, SECRET, a);
  const late = await sync.createConnectCode(db, SECRET, a);
  assert.equal(await sync.connect(db, SECRET, old, 'x'), null);
  await db.query('update connect_codes set expires_at = now()');
  assert.equal(await sync.connect(db, SECRET, late, 'x'), null);
});

test('website and extension sessions cannot stand in for each other', async () => {
  const web = await createSession(db, SECRET, a, 'Phone');
  const ext = await createSession(db, SECRET, a, 'Edge', true);
  assert.equal(await findSession(db, SECRET, web, true), null);
  assert.equal(await findSession(db, SECRET, ext), null);
  const { rows } = await db.query("select extension, round(extract(epoch from expires_at - now()) / 86400)::int as days from sessions order by 1");
  assert.deepEqual(rows, [{ extension: false, days: 30 }, { extension: true, days: 180 }]);
  await db.query("update sessions set last_used_at = now() - interval '1 day', expires_at = now() + interval '1 day'");
  await findSession(db, SECRET, ext, true);
  assert.equal((await db.query("select 1 from sessions where extension and expires_at > now() + interval '179 days'")).rows.length, 1);
});

test('a person sees and disconnects only their own devices', async () => {
  const token = await createSession(db, SECRET, a, 'Edge', true);
  await createSession(db, SECRET, a, 'Phone');
  const devices = await sync.listDevices(db, a);
  assert.deepEqual(devices.map(d => d.name), ['Edge']);
  assert.ok(Math.abs(Date.now() - devices[0]!.lastUsed) < 60_000);
  assert.deepEqual(await sync.listDevices(db, b), []);
  await sync.disconnect(db, b, devices[0]!.id);
  assert.ok(await findSession(db, SECRET, token, true));
  await sync.disconnect(db, a, devices[0]!.id);
  assert.equal(await findSession(db, SECRET, token, true), null);
});

test('saves only on top of the newest revision, and keeps unknown fields', async () => {
  assert.deepEqual(await sync.readData(db, a), { revision: 0, data: EMPTY, saved: null });
  const first = data({ ...sample[0], extra: { x: [1, 'é'] } });
  assert.equal(await sync.saveData(db, a, 0, first), 1);
  assert.equal(await sync.saveData(db, a, 0, data()), null);
  assert.equal(await sync.saveData(db, a, 2, data()), null);
  const saved = await sync.readData(db, a);
  assert.deepEqual([saved.revision, saved.data], [1, first]);
  assert.equal(await sync.saveData(db, a, 1, data(sample[1])), 2);
  assert.equal(await sync.saveData(db, a, 1, data()), null);
  assert.equal((await sync.readData(db, b)).revision, 0);
  assert.equal(await sync.saveData(db, b, 1, data()), null);
});

test('changing a target makes a new revision and leaves the rest alone', async () => {
  await sync.saveData(db, a, 0, data(sample[0], sample[1]));
  await sync.saveData(db, b, 0, data(sample[0]));
  assert.equal(await sync.setTarget(db, a, sample[0].id, 50.5), true);
  const { revision, data: after } = await sync.readData(db, a);
  assert.deepEqual([revision, after], [2, data({ ...sample[0], target: 50.5 }, sample[1])]);
  assert.equal((await sync.readData(db, b)).revision, 1);
  assert.equal(await sync.setTarget(db, a, '9-9', 1), false);
  assert.equal(await sync.setTarget(db, a, sample[0].id, null), true);
  assert.equal((await sync.readData(db, a)).data.watches[0]?.target, null);
});

test('pictures belong to one person and one watched item', async () => {
  const both = data(sample[0], sample[1]);
  await sync.saveData(db, a, 0, both);
  await sync.saveData(db, b, 0, both);
  const [first, second] = [sample[0].id, sample[1].id];
  assert.deepEqual(await sync.missingPictures(db, a, both), [first, second]);
  assert.equal(await sync.savePicture(db, a, first, jpeg), true);
  assert.equal(await sync.savePicture(db, a, '9-9', jpeg), false);
  assert.deepEqual([...(await sync.readPicture(db, a, first))!], [...jpeg]);
  assert.equal(await sync.readPicture(db, b, first), null);
  assert.deepEqual(await sync.missingPictures(db, a, both), [second]);
  assert.deepEqual([...(await sync.listPictures(db, a)).keys()], [first]);
  await sync.savePicture(db, b, first, jpeg);
  await sync.saveData(db, a, 1, data(sample[1]));
  assert.equal(await sync.readPicture(db, a, first), null);
  assert.ok(await sync.readPicture(db, b, first));
  await sync.saveData(db, a, 2, data());
  assert.equal((await db.query('select 1 from pictures')).rows.length, 1);
});

test('recognises JPEG files', () => {
  assert.ok(sync.isJpeg(jpeg));
  for (const s of ['', '<svg onload=alert(1)>', '\x89PNG', 'GIF89a']) assert.ok(!sync.isJpeg(Buffer.from(s, 'latin1')));
});

test('refuses the whole save when one item is wrong, and names it', () => {
  const good = sample[0];
  assert.ok(checkData(data(...sample), ORIGIN));
  assert.ok(checkData(data({ ...good, type: undefined, image: 'https://pictures.example/x.jpg', text: 'a \\u0000 👗' }), ORIGIN));
  const wrong: object[] = [
    { name: 5 }, { brand: 'x'.repeat(301) }, { href: 'javascript:alert(1)' }, { href: `https://evil.example/a--${good.id}` },
    { href: '/en/other--9-9' }, { image: 5 }, { type: 'x' }, { sale: 0 }, { sale: '5' }, { sale: 2e6 }, { lowest: null },
    { target: -1 }, { list: 'x' }, { seenAt: 9e15 }, { history: [] }, { history: [{ t: 2, p: 5 }, { t: 1, p: 5 }] },
    { history: [{ t: 1, p: 0 }] }, { history: Array.from({ length: 101 }, (_, i) => ({ t: i + 1, p: 5 })) },
  ];
  for (const change of wrong) {
    assert.throws(() => checkData(data(sample[1], { ...good, ...change }), ORIGIN),
      (e: InvalidData) => e instanceof InvalidData && e.item === good.id && e.message === `Invalid ${Object.keys(change)[0]}`, JSON.stringify(change).slice(0, 80));
  }
  assert.throws(() => checkData(data(good, good), ORIGIN), /twice/);
  assert.throws(() => checkData(data({ ...good, id: '../x' }), ORIGIN), InvalidData);
  for (const bad of [null, [], {}, { ...data(), version: 2 }, { ...data(), settings: [] }, { ...data(), watches: {} }]) {
    assert.throws(() => checkData(bad, ORIGIN), InvalidData);
  }
  for (const c of ['\u0000', '\ud800']) assert.throws(() => checkData(data({ ...good, extra: c }), ORIGIN), /character/);
});

test('whatever passes the check can be shown', () => {
  const { items, skipped } = readExport({ version: 1, items: checkData(data(...sample), ORIGIN).watches }, ORIGIN);
  assert.deepEqual([items.length, skipped], [sample.length, 0]);
});

test('reads typed prices', () => {
  assert.deepEqual(['65', '65.5', '65,50', '$ 1 200'].map(readPriceText), [65, 65.5, 65.5, 1200]);
  for (const bad of ['', '0', '-5', 'abc', '1.234', '1e3', '9999999']) assert.equal(readPriceText(bad), null, bad);
});
