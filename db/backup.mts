import { run, withDatabase } from './connect.mts';
import { dump } from './dump.mts';
import { backupName, deleteExpired, upload } from './storage.mts';

await run('Backup', async () => {
  const now = new Date();
  const file = await withDatabase('DATABASE_URL_DIRECT', dump);
  await upload(backupName(now), file);
  console.log(`Saved ${backupName(now)} (${file.length} bytes)`);
  // Only after a good backup, so a broken job never removes the last ones.
  console.log(`Deleted ${await deleteExpired(now.getTime())} backups older than 30 days`);
});
