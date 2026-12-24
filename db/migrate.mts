import { run, withDatabase } from './connect.mts';
import { applyMigrations } from './migrations.mts';

await run('Migration', async () => {
  const applied = await withDatabase('DATABASE_URL_DIRECT', applyMigrations);
  console.log(applied.length ? `Applied ${applied.join(', ')}` : 'The database is up to date');
});
