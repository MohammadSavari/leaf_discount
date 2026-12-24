import { randomInt } from 'node:crypto';
import type { Database } from '../../db/migrations.mts';
import { createSession, hash } from './accounts.ts';
import { EMPTY, isRecord, type SyncData } from './sync-data.ts';

// Storage rules for connected extensions, synced data and pictures. Every function takes
// the id of the signed-in person and touches only their rows. No Next.js here.

export interface Device {
  id: string;
  name: string;
  lastUsed: number;
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // without easily confused characters
const plain = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

// A new code replaces the person's earlier one.
export async function createConnectCode(db: Database, secret: string, userId: string): Promise<string> {
  const code = Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
  await db.query(
    `insert into connect_codes (user_id, code_hash, expires_at) values ($1, $2, now() + interval '10 minutes')
     on conflict (user_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at`,
    [userId, hash(secret, 'connect', code)]);
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

// Swaps a connection code for a token. The code is used up, even if it has expired.
export async function connect(db: Database, secret: string, code: string, device: string): Promise<string | null> {
  const { rows } = await db.query(
    'delete from connect_codes where code_hash = $1 returning user_id::text, expires_at > now() as valid',
    [hash(secret, 'connect', plain(code))]);
  return rows[0]?.valid === true ? createSession(db, secret, String(rows[0].user_id), device, true) : null;
}

export async function listDevices(db: Database, userId: string): Promise<Device[]> {
  const { rows } = await db.query(
    `select encode(token_hash, 'hex') as id, device_name as name, (extract(epoch from last_used_at) * 1000)::float8 as "lastUsed"
     from sessions where user_id = $1 and extension and expires_at > now() order by last_used_at desc`, [userId]);
  return rows as unknown as Device[];
}

export async function disconnect(db: Database, userId: string, deviceId: string) {
  await db.query(
    "delete from sessions where user_id = $1 and extension and encode(token_hash, 'hex') = $2", [userId, deviceId]);
}

export async function readData(db: Database, userId: string) {
  const { rows } = await db.query(
    `select revision::float8 as revision, data, (extract(epoch from updated_at) * 1000)::float8 as saved
     from user_data where user_id = $1`, [userId]);
  const row = rows[0] as { revision: number; data: SyncData; saved: number } | undefined;
  return row ?? { revision: 0, data: EMPTY, saved: null };
}

// SQL for the deals that are shown: still discounted, and seen in the last 30 days.
export const ACTIVE_DEAL = "not ended and seen_at >= now() - interval '30 days'";

// Deletes pictures of items that are neither watched nor a deal any more.
export async function prunePictures(db: Database, userId: string) {
  await db.query(
    `delete from pictures where user_id = $1
       and product_id not in (select w ->> 'id' from user_data, jsonb_array_elements(data -> 'watches') w where user_id = $1)
       and product_id not in (select product_id from deals where user_id = $1 and ${ACTIVE_DEAL})`, [userId]);
}

// Must run in a transaction. Returns the new revision, or null if the data was based on an old one.
export async function saveData(db: Database, userId: string, revision: number, data: SyncData): Promise<number | null> {
  const json = JSON.stringify(data);
  const { rows } = revision === 0
    ? await db.query(
      `insert into user_data (user_id, data) values ($1, $2::text::jsonb)
       on conflict do nothing returning revision::float8 as revision`, [userId, json])
    : await db.query(
      `update user_data set data = $2::text::jsonb, revision = revision + 1, updated_at = now()
       where user_id = $1 and revision = $3 returning revision::float8 as revision`, [userId, json, revision]);
  if (!rows[0]) return null;
  await prunePictures(db, userId);
  return Number(rows[0].revision);
}

// Must run in a transaction. Returns false if the item is no longer watched.
export async function setTarget(db: Database, userId: string, productId: string, target: number | null): Promise<boolean> {
  const { rows } = await db.query('select data from user_data where user_id = $1 for update', [userId]);
  const data = rows[0]?.data as SyncData | undefined;
  if (!data?.watches.some(w => w.id === productId)) return false;
  const watches = data.watches.map(w => (w.id === productId ? { ...w, target } : w));
  await db.query(
    'update user_data set data = $2::text::jsonb, revision = revision + 1, updated_at = now() where user_id = $1',
    [userId, JSON.stringify({ ...data, watches })]);
  return true;
}

export const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

// Must run in a transaction. Returns false if the item is neither watched nor a deal, so nothing else can be stored.
export async function savePicture(db: Database, userId: string, productId: string, image: Uint8Array): Promise<boolean> {
  // The lock keeps a save from removing the item, and its picture, at the same moment.
  const { rows } = await db.query('select data from user_data where user_id = $1 for update', [userId]);
  const data = rows[0]?.data as SyncData | undefined;
  if (!data?.watches.some(w => w.id === productId)) {
    const deal = await db.query(`select 1 from deals where user_id = $1 and product_id = $2 and ${ACTIVE_DEAL} for update`, [userId, productId]);
    if (!deal.rows.length) return false;
  }
  await db.query(
    `insert into pictures (user_id, product_id, image) values ($1, $2, $3)
     on conflict (user_id, product_id) do update set image = excluded.image, updated_at = now()`, [userId, productId, image]);
  return true;
}

export async function readPicture(db: Database, userId: string, productId: string): Promise<Uint8Array | null> {
  const { rows } = await db.query('select image from pictures where user_id = $1 and product_id = $2', [userId, productId]);
  return (rows[0]?.image as Uint8Array | undefined) ?? null;
}

// Each product with a picture, and when it was saved.
export async function listPictures(db: Database, userId: string): Promise<Map<string, number>> {
  const { rows } = await db.query(
    'select product_id, floor(extract(epoch from updated_at) * 1000)::float8 as saved from pictures where user_id = $1', [userId]);
  return new Map(rows.map(r => [String(r.product_id), Number(r.saved)]));
}

export async function missingPictures(db: Database, userId: string, data: SyncData): Promise<string[]> {
  const have = await listPictures(db, userId);
  return data.watches.filter(isRecord).map(w => String(w.id)).filter(id => !have.has(id));
}
