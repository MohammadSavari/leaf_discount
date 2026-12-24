import pg from 'pg';

export function setting(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

export function databaseUrl(name: string): string {
  const value = setting(name);
  if (!URL.canParse(value)) throw new Error(`${name} is not a valid address`);
  const url = new URL(value);
  url.searchParams.set('sslmode', 'verify-full'); // always check the server's certificate
  return url.href;
}

// Runs a task with a database connection, then closes it.
export async function withDatabase<T>(name: string, task: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: databaseUrl(name), connectionTimeoutMillis: 20_000 });
  await client.connect();
  try {
    return await task(client);
  } finally {
    await client.end();
  }
}

// Runs a command. Errors are reduced to their message, so secrets never reach a log.
export async function run(name: string, task: () => Promise<void>) {
  try {
    await task();
  } catch (error) {
    // A refused connection has a code but no message.
    const { message, code } = error as { message?: string; code?: string };
    console.error(`${name} failed:`, message || code || 'unknown error');
    process.exitCode = 1;
  }
}
