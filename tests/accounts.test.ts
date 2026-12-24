import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { applyMigrations, type Database } from '../db/migrations.mts';
import * as accounts from '../src/lib/accounts.ts';
import { memoryDatabase } from './memory.ts';

const SECRET = 'test-secret';
const ADMIN = 'ABCD-EFGH-JKLM-NPQR';
const A = 'a@example.com';
const B = 'b@example.com';

const db: Database = memoryDatabase();
await applyMigrations(db);
let network = 0;

const ask = (email: string, from = `network ${network++}`) => accounts.createCode(db, SECRET, email, from);
const enter = (email: string, code: string) => accounts.signInWithCode(db, SECRET, email, code, 'Phone');
const later = (minutes: number) => db.query(`update codes set created_at = created_at - $1 * interval '1 minute', expires_at = expires_at - $1 * interval '1 minute'`, [minutes]);
const codeFor = async (email: string) => {
  const r = await ask(email);
  assert.ok(r.result === 'created' && r.code, 'expected a code');
  return r.code;
};
const wrong = (code: string) => (code === '000000' ? '000001' : '000000');
const signIn = async (email: string) => {
  const token = await enter(email, await codeFor(email));
  assert.ok(token);
  return token;
};

beforeEach(async () => {
  await db.query('truncate users, invites, codes, settings, sessions, user_data, issues');
});

test('while sign-ups are closed, only registered people get a code', async () => {
  const refused = await ask(A);
  assert.ok(refused.result === 'created' && refused.code === null);
  await accounts.addPerson(db, B);
  assert.ok(await signIn(B));
});

test('an address that may not enter cannot sign in with any code', async () => {
  await ask(A);
  for (const code of ['', '000000', 'null']) assert.equal(await enter(A, code), null);
  assert.deepEqual((await db.query('select 1 from users')).rows, []);
});

test('while sign-ups are open anyone can join, and stays after they close', async () => {
  await accounts.setSignupsOpen(db, true);
  await signIn(A);
  await accounts.setSignupsOpen(db, false);
  assert.equal(await accounts.signupsOpen(db), false);
  await later(3);
  assert.ok(await signIn(A));
  const other = await ask(B);
  assert.ok(other.result === 'created' && other.code === null);
});

test('closing sign-ups stops a code that was already sent to a new person', async () => {
  await accounts.setSignupsOpen(db, true);
  const code = await codeFor(A);
  await accounts.setSignupsOpen(db, false);
  assert.equal(await enter(A, code), null);
});

test('a code works once, for its own address, and for 10 minutes', async () => {
  await accounts.addPerson(db, A);
  await accounts.addPerson(db, B);
  const code = await codeFor(A);
  await codeFor(B);
  assert.equal(await enter(B, code === '000000' ? '000001' : code), null);
  assert.ok(await enter(A, code));
  assert.equal(await enter(A, code), null);
  await later(3);
  const late = await codeFor(A);
  await later(11);
  assert.equal(await enter(A, late), null);
});

test('a new code cancels the old one', async () => {
  await accounts.addPerson(db, A);
  const old = await codeFor(A);
  await later(3);
  const fresh = await codeFor(A);
  if (old !== fresh) assert.equal(await enter(A, old), null);
  assert.ok(await enter(A, fresh));
});

test('the sixth try is refused, even with the right code', async () => {
  await accounts.addPerson(db, A);
  const code = await codeFor(A);
  for (let i = 0; i < 5; i++) assert.equal(await enter(A, wrong(code)), null);
  assert.equal(await enter(A, code), null);
});

test('limits how often codes are sent, the same for unknown addresses', async () => {
  await accounts.addPerson(db, A);
  for (const email of [A, B]) {
    await ask(email);
    const soon = await ask(email);
    assert.ok(soon.result === 'wait' && soon.seconds > 100 && soon.seconds <= 120, email);
    for (let i = 0; i < 7; i++) {
      await later(3);
      assert.equal((await ask(email)).result, 'created');
    }
    await later(3);
    assert.equal((await ask(email)).result, 'limit', email);
  }
});

test('limits codes per network', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await ask(`p${i}@example.com`, 'same')).result, 'created');
  assert.equal((await ask('p6@example.com', 'same')).result, 'limit');
  assert.equal((await ask('p6@example.com', 'other')).result, 'created');
});

test('stores no code, token or network address as text', async () => {
  await accounts.addPerson(db, A);
  const code = await codeFor(A);
  const token = await enter(A, code);
  const { rows } = await db.query("select (select string_agg(c::text, '') from codes c) || (select string_agg(s::text, '') from sessions s) as all");
  for (const secret of [code, String(token), 'network ']) assert.ok(!String(rows[0]?.all).replace(/\\x[0-9a-f]+/g, '').includes(secret));
});

test('the admin code signs in one admin', async () => {
  const signInAsAdmin = (given: string) => accounts.signInAsAdmin(db, SECRET, ADMIN, given, 'Phone');
  assert.equal(await signInAsAdmin('ABCD-EFGH-JKLM-NPQX'), null);
  assert.equal(await signInAsAdmin(''), null);
  const first = await accounts.findSession(db, SECRET, String(await signInAsAdmin(ADMIN)));
  const second = await accounts.findSession(db, SECRET, String(await signInAsAdmin(` ${ADMIN} `)));
  assert.ok(first?.isAdmin);
  assert.deepEqual(first, second);
  await assert.rejects(accounts.signInAsAdmin(db, SECRET, 'short', 'short', 'Phone'), /at least 16/);
  await assert.rejects(accounts.signInAsAdmin(db, SECRET, '', '', 'Phone'), /at least 16/);
});

test('a session belongs to one person and ends when told to, or after 30 days', async () => {
  await accounts.addPerson(db, A);
  await accounts.addPerson(db, B);
  const [a, b] = [await signIn(A), await signIn(B)];
  const find = (token: string) => accounts.findSession(db, SECRET, token);
  assert.deepEqual([(await find(a))?.email, (await find(a))?.isAdmin], [A, false]);
  assert.equal((await find(b))?.email, B);
  assert.equal(await find('made-up'), null);
  assert.equal(await accounts.findSession(db, 'other-secret', a), null);
  await accounts.endSession(db, SECRET, a);
  assert.equal(await find(a), null);
  await db.query('update sessions set expires_at = now()');
  assert.equal(await find(b), null);
});

test('removing a person ends their access and deletes only their data', async () => {
  await accounts.addPerson(db, A);
  await accounts.addPerson(db, B);
  const [a, b] = [await signIn(A), await signIn(B)];
  await accounts.signInAsAdmin(db, SECRET, ADMIN, ADMIN, 'Phone');
  assert.deepEqual(await accounts.listPeople(db), [{ email: A, joined: true }, { email: B, joined: true }]);
  await accounts.removePerson(db, A);
  assert.equal(await accounts.findSession(db, SECRET, a), null);
  assert.equal((await accounts.findSession(db, SECRET, b))?.email, B);
  assert.deepEqual((await accounts.listPeople(db)).map(p => p.email), [B]);
});

test('accepts only plain e-mail addresses', () => {
  assert.equal(accounts.readEmail(' Name.x+y@Example.CA '), 'name.x+y@example.ca');
  for (const bad of ['', 'a', 'a@b', 'a@b.com,c@d.com', 'a b@c.com', 'a@b.com\nbcc:x@y.com', '<a@b.com>', 5, null, 'a@' + 'x'.repeat(260) + '.com']) {
    assert.equal(accounts.readEmail(bad), null, String(bad));
  }
});
