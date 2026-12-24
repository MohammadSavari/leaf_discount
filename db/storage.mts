import { AwsClient } from 'aws4fetch';
import { setting } from './connect.mts';

const PREFIX = 'database/';
const DAY = 24 * 60 * 60 * 1000;
const KEEP = 30 * DAY;

export const backupName = (now: Date) => `${PREFIX}${now.toISOString().replaceAll(':', '-')}.gz`;

// When a backup was made, read from its name. Null for any other file.
export function backupTime(name: string): number | null {
  const m = /^database\/(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d\.\d{3}Z)\.gz$/.exec(name);
  return m ? Date.parse(`${m[1]}:${m[2]}:${m[3]}`) : null;
}

export const isExpired = (name: string, now: number) => {
  const time = backupTime(name);
  return time !== null && now - time > KEEP;
};

async function request(path: string, init: RequestInit = {}) {
  const endpoint = new URL(setting('B2_ENDPOINT'));
  if (endpoint.protocol !== 'https:') throw new Error('B2_ENDPOINT must start with https://');
  const client = new AwsClient({
    accessKeyId: setting('B2_KEY_ID'),
    secretAccessKey: setting('B2_APPLICATION_KEY'),
    service: 's3',
    region: endpoint.hostname.split('.')[1],
  });
  const response = await client.fetch(`${endpoint.origin}/${setting('B2_BUCKET')}${path}`, {
    ...init,
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`Backblaze answered ${response.status} to ${init.method ?? 'GET'}`);
  return response;
}

export const download = async (name: string) => Buffer.from(await (await request(`/${name}`)).arrayBuffer());

// Saves a backup and reads it back, to be sure it arrived whole.
export async function upload(name: string, file: Buffer) {
  await request(`/${name}`, { method: 'PUT', body: new Uint8Array(file) });
  if (!file.equals(await download(name))) throw new Error('The saved backup differs from the original');
}

// Backblaze keeps old versions of a file, so list and delete exact versions.
async function versions() {
  const xml = await (await request(`?versions&prefix=${encodeURIComponent(PREFIX)}`)).text();
  return [...xml.matchAll(/<Version>(.*?)<\/Version>/gs)].map(([, v = '']) => ({
    name: /<Key>(.*?)<\/Key>/.exec(v)?.[1] ?? '',
    id: /<VersionId>(.*?)<\/VersionId>/.exec(v)?.[1] ?? '',
  }));
}

export const listBackups = async () =>
  (await versions()).map(v => v.name).filter(name => backupTime(name) !== null).sort();

export async function deleteExpired(now: number): Promise<number> {
  const expired = (await versions()).filter(v => v.id && isExpired(v.name, now));
  for (const v of expired) await request(`/${v.name}?versionId=${encodeURIComponent(v.id)}`, { method: 'DELETE' });
  return expired.length;
}
