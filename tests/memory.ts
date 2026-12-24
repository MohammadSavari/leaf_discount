import { PGlite } from '@electric-sql/pglite';
import type { Database } from '../db/migrations.mts';

// A database in memory, so tests never touch the real one.
export function memoryDatabase(): Database {
  const memory = new PGlite();
  return {
    async query(sql, values) {
      if (values) return memory.query<Record<string, unknown>>(sql, values);
      return { rows: ((await memory.exec(sql)).at(-1)?.rows ?? []) as Record<string, unknown>[] };
    },
  };
}
