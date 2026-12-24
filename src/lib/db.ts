import 'server-only';
import pg from 'pg';
import { databaseUrl } from '../../db/connect.mts';
import type { Database } from '../../db/migrations.mts';

// Kept on globalThis so reloading code during development does not open more connections.
const shared = globalThis as unknown as { pool?: pg.Pool };

export function db(): pg.Pool {
  if (!shared.pool) {
    shared.pool = new pg.Pool({
      connectionString: databaseUrl('DATABASE_URL'),
      max: 5,
      connectionTimeoutMillis: 10_000,
    });
    // An idle connection may be closed by the database. The pool opens a new one when needed.
    shared.pool.on('error', () => console.error('An idle database connection was closed'));
  }
  return shared.pool;
}

export async function transaction<T>(task: (client: Database) => Promise<T>): Promise<T> {
  const client = await db().connect();
  try {
    await client.query('begin');
    const result = await task(client);
    await client.query('commit');
    client.release();
    return result;
  } catch (error) {
    client.release(true); // closing the connection also undoes the transaction
    throw error;
  }
}
