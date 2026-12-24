import { gunzipSync, gzipSync } from 'node:zlib';
import { applyMigrations, type Database } from './migrations.mts';

// Tables in the order they are restored: a table comes after those it refers to.
export const SAVED = ['settings', 'invites', 'users', 'user_data', 'issues'];
// Left out on purpose. After a restore, people sign in and connect again, the extension
// sends the pictures and deals again, and the restore itself fills the migrations table.
export const LEFT_OUT = ['codes', 'sessions', 'connect_codes', 'pictures', 'deals', 'migrations'];

// A compressed file with one line per table: its name, a tab, and its rows as JSON.
// The rows stay text from start to finish, so no value is changed along the way.
export async function dump(db: Database): Promise<Buffer> {
  await db.query('begin isolation level repeatable read read only'); // one moment in time
  try {
    const lines = [];
    for (const table of SAVED) {
      const { rows } = await db.query(`select coalesce(jsonb_agg(to_jsonb(t)), '[]')::text as data from ${table} t`);
      lines.push(`${table}\t${rows[0]?.data}\n`);
    }
    return gzipSync(lines.join(''));
  } finally {
    await db.query('rollback');
  }
}

// Fills an empty database from a backup, all or nothing.
export async function restore(db: Database, file: Buffer) {
  const found = await db.query("select 1 from information_schema.tables where table_schema = 'public' limit 1");
  if (found.rows.length) throw new Error('The database to restore into is not empty');

  const tables = new Map(gunzipSync(file).toString('utf8').split('\n').filter(Boolean).map(line => {
    const tab = line.indexOf('\t');
    return [line.slice(0, tab), line.slice(tab + 1)] as const;
  }));
  // Older backups may lack tables added since. Those stay empty.
  if (!tables.has('users')) throw new Error('The backup is incomplete');

  await applyMigrations(db);
  await db.query('begin');
  try {
    for (const table of SAVED) {
      const data = tables.get(table);
      if (!data) continue;
      // Only the columns in the backup, so columns added since then get their defaults.
      const keys = await db.query('select quote_ident(jsonb_object_keys($1::text::jsonb -> 0)) as name', [data]);
      if (!keys.rows.length) continue;
      const columns = keys.rows.map(r => r.name).join(', ');
      await db.query(
        `insert into ${table} (${columns}) overriding system value
         select ${columns} from jsonb_populate_recordset(null::${table}, $1::text::jsonb)`, [data]);
    }
    // New rows must continue after the restored ids.
    for (const table of ['users', 'issues']) {
      await db.query(`select setval(pg_get_serial_sequence('${table}', 'id'), coalesce(max(id), 1), max(id) is not null) from ${table}`);
    }
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}
