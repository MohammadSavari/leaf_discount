import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { Database } from '../../db/migrations.mts';

// Rules for sign-in codes, sessions and who may enter. No Next.js here, so it can be tested.

export const RESEND_SECONDS = 120;
const MAX_TRIES = 5;
const PER_ADDRESS_A_DAY = 8;
const PER_NETWORK_AN_HOUR = 5;
const SENT_A_DAY = 50;
const MIN_ADMIN_CODE = 16;

export interface User {
  id: string;
  email: string | null;
  isAdmin: boolean;
}

export interface Person {
  email: string;
  joined: boolean;
}

// Keyed, because a plain hash of a 6-digit code can be reversed by trying them all.
// The label keeps hashes made for one purpose from being accepted for another.
export const hash = (secret: string, label: string, value: string) =>
  createHmac('sha256', secret).update(`${label}:${value}`).digest();

export function readEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@<>,;:"()[\]\\]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email) ? email : null;
}

export async function signupsOpen(db: Database): Promise<boolean> {
  return (await db.query('select signups_open from settings')).rows[0]?.signups_open === true;
}

export async function setSignupsOpen(db: Database, open: boolean) {
  await db.query(
    'insert into settings (signups_open) values ($1) on conflict (only_row) do update set signups_open = excluded.signups_open',
    [open]);
}

async function mayEnter(db: Database, email: string): Promise<boolean> {
  const { rows } = await db.query(
    `select exists (select 1 from users where email = $1)
         or exists (select 1 from invites where email = $1)
         or coalesce((select signups_open from settings), false) as ok`, [email]);
  return rows[0]?.ok === true;
}

export type CodeRequest =
  | { result: 'created'; id: string; code: string | null } // no code: the address may not enter
  | { result: 'wait'; seconds: number }
  | { result: 'limit' };

// Must run in a transaction. Callers must answer the same way with and without a code,
// so nobody can find out which addresses are registered.
export async function createCode(db: Database, secret: string, email: string, address: string): Promise<CodeRequest> {
  await db.query('select pg_advisory_xact_lock(4022)'); // one at a time, so the limits hold
  await db.query("delete from codes where created_at < now() - interval '1 day'");
  const network = hash(secret, 'network', address);
  const { rows } = await db.query(
    `select
       (select ceil(extract(epoch from max(created_at) + $3 * interval '1 second' - now()))::int from codes where email = $1) as wait,
       (select count(*)::int from codes where email = $1) as address,
       (select count(*)::int from codes where network = $2 and created_at > now() - interval '1 hour') as network,
       (select count(*)::int from codes where code_hash is not null) as sent`,
    [email, network, RESEND_SECONDS]);
  const n = rows[0] as { wait: number | null; address: number; network: number; sent: number };
  if (n.wait !== null && n.wait > 0) return { result: 'wait', seconds: n.wait };
  if (n.address >= PER_ADDRESS_A_DAY || n.network >= PER_NETWORK_AN_HOUR) return { result: 'limit' };

  const allowed = await mayEnter(db, email) && n.sent < SENT_A_DAY;
  const code = allowed ? String(randomInt(1_000_000)).padStart(6, '0') : null;
  await db.query('update codes set used = true where email = $1', [email]); // only the newest works
  const created = await db.query(
    `insert into codes (email, code_hash, network, expires_at)
     values ($1, $2, $3, now() + interval '10 minutes') returning id::text`,
    [email, code && hash(secret, 'code', `${email}:${code}`), network]);
  return { result: 'created', id: String(created.rows[0]?.id), code };
}

// Forgets a code that could not be sent, so the person can ask again straight away.
export async function forgetCode(db: Database, id: string) {
  await db.query('delete from codes where id = $1', [id]);
}

// Signs in with an e-mailed code. Returns the session token, or null.
export async function signInWithCode(db: Database, secret: string, email: string, code: string, device: string) {
  // The try is counted before the code is compared, so simultaneous tries gain nothing.
  const { rows } = await db.query(
    `update codes set tries = tries + 1
     where id = (select max(id) from codes where email = $1) and not used and expires_at > now() and tries < $2
     returning id::text, code_hash`, [email, MAX_TRIES]);
  const row = rows[0] as { id: string; code_hash: Uint8Array | null } | undefined;
  if (!row?.code_hash || !timingSafeEqual(row.code_hash, hash(secret, 'code', `${email}:${code}`))) return null;
  const used = await db.query('update codes set used = true where id = $1 and not used returning id', [row.id]);
  if (!used.rows.length || !(await mayEnter(db, email))) return null;

  const user = await db.query(
    'insert into users (email) values ($1) on conflict (email) do update set email = excluded.email returning id::text', [email]);
  return createSession(db, secret, String(user.rows[0]?.id), device);
}

// Signs in with the admin code. It has no limit on tries, so it must be long.
export async function signInAsAdmin(db: Database, secret: string, adminCode: string, given: string, device: string) {
  if (adminCode.length < MIN_ADMIN_CODE) throw new Error(`ADMIN_CODE must have at least ${MIN_ADMIN_CODE} characters`);
  if (!timingSafeEqual(hash(secret, 'admin', adminCode), hash(secret, 'admin', given.trim()))) return null;
  const { rows } = await db.query(
    `insert into users (is_admin) values (true)
     on conflict (is_admin) where is_admin do update set is_admin = true returning id::text`);
  return createSession(db, secret, String(rows[0]?.id), device);
}

// Website visits last 30 days from the last use, connected extensions 180.
const LIFETIME = "case when extension then interval '180 days' else interval '30 days' end";

export async function createSession(db: Database, secret: string, userId: string, device: string, extension = false): Promise<string> {
  await db.query('delete from sessions where expires_at < now()');
  const token = randomBytes(32).toString('base64url');
  await db.query(
    `insert into sessions (token_hash, user_id, device_name, extension, expires_at)
     select $1, $2, $3, extension, now() + ${LIFETIME} from (select $4::boolean as extension) e`,
    [hash(secret, 'session', token), userId, device.slice(0, 200), extension]);
  return token;
}

// The person a session belongs to. Each use extends it. A website session does not work
// for the extension's calls, nor the other way round.
export async function findSession(db: Database, secret: string, token: string, extension = false): Promise<User | null> {
  const tokenHash = hash(secret, 'session', token);
  const { rows } = await db.query(
    `select u.id::text, u.email, u.is_admin, s.last_used_at < now() - interval '1 hour' as stale
     from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.extension = $2 and s.expires_at > now()`, [tokenHash, extension]);
  const row = rows[0] as { id: string; email: string | null; is_admin: boolean; stale: boolean } | undefined;
  if (!row) return null;
  if (row.stale) {
    await db.query(
      `update sessions set last_used_at = now(), expires_at = now() + ${LIFETIME} where token_hash = $1`, [tokenHash]);
  }
  return { id: row.id, email: row.email, isAdmin: row.is_admin };
}

export async function endSession(db: Database, secret: string, token: string) {
  await db.query('delete from sessions where token_hash = $1', [hash(secret, 'session', token)]);
}

// Everyone who may enter, apart from the admin.
export async function listPeople(db: Database): Promise<Person[]> {
  const { rows } = await db.query(
    `select email, bool_or(joined) as joined from (
       select email, false as joined from invites union all select email, true from users where not is_admin
     ) p group by email order by email`);
  return rows as unknown as Person[];
}

export async function addPerson(db: Database, email: string) {
  await db.query('insert into invites (email) values ($1) on conflict do nothing', [email]);
}

// Must run in a transaction. Deletes the registration and, if they joined, the account and all its data.
export async function removePerson(db: Database, email: string) {
  await db.query('update codes set used = true where email = $1', [email]);
  await db.query('delete from invites where email = $1', [email]);
  await db.query('delete from users where email = $1 and not is_admin', [email]);
}
