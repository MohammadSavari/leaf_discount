import { run, withDatabase } from './connect.mts';
import { restore } from './dump.mts';
import { download, listBackups } from './storage.mts';

// Without a name, lists the backups. With one, restores it into RESTORE_DATABASE_URL,
// which must be an empty database. It never uses the live database's variables.
await run('Restore', async () => {
  const name = process.argv[2];
  const backups = await listBackups();
  if (!name) return console.log(backups.join('\n') || 'There are no backups');
  if (!backups.includes(name)) throw new Error('There is no backup with that name');
  const file = await download(name);
  await withDatabase('RESTORE_DATABASE_URL', db => restore(db, file));
  console.log(`Restored ${name}`);
});
