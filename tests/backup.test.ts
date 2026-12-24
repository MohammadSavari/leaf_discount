import assert from 'node:assert/strict';
import test from 'node:test';
import { gunzipSync, gzipSync } from 'node:zlib';
import { dump, LEFT_OUT, restore, SAVED } from '../db/dump.mts';
import { applyMigrations } from '../db/migrations.mts';
import { backupName, backupTime, isExpired } from '../db/storage.mts';
import { memoryDatabase } from './memory.ts';

const source = memoryDatabase();
await applyMigrations(source);
await source.query("insert into invites (email) values ('a@example.com'), ('b@example.com')");
await source.query("insert into users (email) values ('gone@example.com'), ('a@example.com'), ('b@example.com')");
await source.query("delete from users where email = 'gone@example.com'");
await source.query(`insert into user_data (user_id, revision, data) values
  (2, 9007199254740993, '{"name": "Écharpe\\t\\n\\"x\\" 👗", "price": 69.95, "none": null}'), (3, 1, '{}')`);
await source.query("insert into sessions (token_hash, user_id, device_name, expires_at) values ('\\x01', 2, 'SECRET-PHONE', now())");
await source.query('insert into settings (signups_open) values (true)');
const file = await dump(source);

test('every table is either saved or left out on purpose', async () => {
  const { rows } = await source.query("select table_name as name from information_schema.tables where table_schema = 'public'");
  assert.deepEqual(rows.map(r => r.name).sort(), [...SAVED, ...LEFT_OUT].sort());
});

test('a restored database holds exactly the same data', async () => {
  const copy = memoryDatabase();
  await restore(copy, file);
  for (const table of SAVED) {
    const all = `select to_jsonb(t)::text as row from ${table} t order by 1`;
    assert.deepEqual((await copy.query(all)).rows, (await source.query(all)).rows, table);
  }
  const { rows } = await copy.query("insert into users (email) values ('new@example.com') returning id");
  assert.equal(Number(rows[0]?.id), 4);
});

test('restores a backup made before newer tables existed', async () => {
  const old = gzipSync('users\t[{"id": 7, "email": "a@example.com"}]\n');
  const copy = memoryDatabase();
  await restore(copy, old);
  assert.deepEqual((await copy.query('select id::int, email, is_admin from users')).rows, [{ id: 7, email: 'a@example.com', is_admin: false }]);
});

test('leaves out sessions', () => {
  assert.ok(!gunzipSync(file).includes('SECRET-PHONE'));
});

test('refuses to restore over existing tables or from a damaged file', async () => {
  await assert.rejects(restore(source, file), /not empty/);
  await assert.rejects(restore(memoryDatabase(), gzipSync('invites\t[]\n')), /incomplete/);
  await assert.rejects(restore(memoryDatabase(), file.subarray(0, 50)));
});

test('only backups older than 30 days expire', () => {
  const made = new Date('2026-12-24T08:00:00.123Z');
  const name = backupName(made);
  const day = 86_400_000;
  assert.equal(backupTime(name), made.getTime());
  assert.equal(isExpired(name, made.getTime() + 30 * day), false);
  assert.equal(isExpired(name, made.getTime() + 31 * day), true);
  assert.equal(isExpired('database/notes.txt', Infinity), false);
  assert.equal(isExpired('other/2026-12-24T08-00-00.123Z.gz', Infinity), false);
});
