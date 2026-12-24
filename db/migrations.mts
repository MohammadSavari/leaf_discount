import { readdirSync, readFileSync } from 'node:fs';

const FOLDER = new URL('./migrations/', import.meta.url);

export interface Database {
  query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

// Applies every migration not applied yet, all or nothing, and returns their names.
// Never edit a migration that has been applied: add a new file instead.
export async function applyMigrations(db: Database): Promise<string[]> {
  const files = readdirSync(FOLDER).filter(f => f.endsWith('.sql')).sort();
  await db.query('begin');
  try {
    // Two deployments at once wait for each other. The number only has to be unique.
    await db.query('select pg_advisory_xact_lock(4021)');
    await db.query('create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())');
    const { rows } = await db.query('select name from migrations');
    const done = new Set(rows.map(r => r.name));
    const pending = files.filter(f => !done.has(f));
    for (const name of pending) {
      await db.query(readFileSync(new URL(name, FOLDER), 'utf8'));
      await db.query('insert into migrations (name) values ($1)', [name]);
    }
    await db.query('commit');
    return pending;
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}
