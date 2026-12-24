import pg from 'pg';
import { applyMigrations } from './migrations.mts';

// Errors are reduced to their message, so the connection string never reaches a log.
function connectionString() {
  const value = process.env.DATABASE_URL_DIRECT;
  if (!value) throw new Error('DATABASE_URL_DIRECT is not set');
  if (!URL.canParse(value)) throw new Error('DATABASE_URL_DIRECT is not a valid address');
  const url = new URL(value);
  url.searchParams.set('sslmode', 'verify-full'); // always check the server's certificate
  return url.href;
}

try {
  const client = new pg.Client({ connectionString: connectionString(), connectionTimeoutMillis: 20_000 });
  await client.connect();
  try {
    const applied = await applyMigrations(client);
    console.log(applied.length ? `Applied ${applied.join(', ')}` : 'The database is up to date');
  } finally {
    await client.end();
  }
} catch (error) {
  // A refused connection has a code but no message.
  const { message, code } = error as { message?: string; code?: string };
  console.error('Migration failed:', message || code || 'unknown error');
  process.exitCode = 1;
}
