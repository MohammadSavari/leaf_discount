import assert from 'node:assert/strict';
import test from 'node:test';
import { applyMigrations, type Database } from '../db/migrations.mts';
import { memoryDatabase } from './memory.ts';

const db = memoryDatabase();
const count = async (table: string) => (await db.query(`select count(*)::int as n from ${table}`)).rows[0]?.n;

test('applies each migration once', async () => {
  assert.deepEqual(await applyMigrations(db), ['001_accounts.sql', '002_access.sql', '003_sync.sql', '004_deals.sql', '005_deal_history.sql']);
  assert.deepEqual(await applyMigrations(db), []);
});

test('undoes everything when a migration fails', async () => {
  const fresh = memoryDatabase();
  const failing: Database = {
    query(sql, values) {
      if (sql.startsWith('insert into migrations')) throw new Error('stop');
      return fresh.query(sql, values);
    },
  };
  await assert.rejects(applyMigrations(failing), /stop/);
  const { rows } = await fresh.query("select 1 from information_schema.tables where table_schema = 'public'");
  assert.equal(rows.length, 0);
});

test('deleting a user deletes their data and nobody else’s', async () => {
  for (const email of ['a@example.com', 'b@example.com']) {
    const { rows } = await db.query('insert into users (email) values ($1) returning id', [email]);
    const id = rows[0]?.id;
    await db.query('insert into user_data (user_id, data) values ($1, $2)', [id, '{}']);
    await db.query("insert into sessions (token_hash, user_id, device_name, expires_at) values (sha256($1::text::bytea), $2, 'Phone', now())", [email, id]);
    await db.query("insert into issues (user_id, kind, message, app_version) values ($1, 'bug', 'x', '1')", [id]);
  }
  await db.query('delete from users where email = $1', ['a@example.com']);
  for (const table of ['users', 'user_data', 'sessions', 'issues']) assert.equal(await count(table), 1, table);
});

test('refuses addresses that are not in lower case', async () => {
  for (const table of ['invites', 'users']) {
    await assert.rejects(db.query(`insert into ${table} (email) values ($1)`, ['A@example.com']));
  }
});
