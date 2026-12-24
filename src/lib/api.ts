import 'server-only';
import { findSession } from './accounts';
import { db } from './db';
import { authSecret } from './session';
import { InvalidData } from './sync-data';

// Shared by the calls the browser extension makes. docs/EXTENSION_SYNC.md describes them.
// They read only the Authorization header, never the website's cookie, so another
// site cannot make a visitor's browser call them.

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function answer(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export const bearer = (request: Request) =>
  /^Bearer ([\w-]{20,100})$/.exec(request.headers.get('authorization') ?? '')?.[1] ?? null;

export async function apiUser(request: Request) {
  const token = bearer(request);
  const user = token && await findSession(db(), authSecret(), token, true);
  if (!user) throw new ApiError(401, 'Not connected');
  return user;
}

// Stops reading as soon as the limit is passed, whatever size the sender claims.
export async function readBody(request: Request, limit: number): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > limit) throw new ApiError(413, 'Too large');
      chunks.push(chunk);
    }
  }
  return Buffer.concat(chunks);
}

export async function readJson(request: Request, limit: number): Promise<unknown> {
  const body = await readBody(request, limit);
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
  } catch {
    throw new ApiError(400, 'Not valid JSON');
  }
}

// Turns errors into JSON answers without internal details.
export async function api(task: () => Promise<Response>): Promise<Response> {
  try {
    return await task();
  } catch (error) {
    if (error instanceof ApiError) return answer({ error: error.message }, error.status);
    if (error instanceof InvalidData) return answer({ error: error.message, item: error.item }, 400);
    console.error('An API call failed:', error instanceof Error ? error.message : 'unknown error');
    return answer({ error: 'Something went wrong' }, 500);
  }
}
