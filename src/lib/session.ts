import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { setting } from '../../db/connect.mts';
import { endSession, findSession, type User } from './accounts';
import { SESSION_COOKIE } from './cookie';
import { db } from './db';

export const authSecret = () => {
  const secret = setting('AUTH_SECRET');
  if (secret.length < 32) throw new Error('AUTH_SECRET must have at least 32 characters');
  return secret;
};

// The signed-in person, or null. Read from the session every time, never from submitted data.
export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? findSession(db(), authSecret(), token) : null;
});

// Every page and action except signing in must call one of these two first.
export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect('/sign-in');
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  return user.isAdmin ? user : redirect('/');
}

export async function startSession(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 365 * 24 * 60 * 60, // the database decides when it really ends
  });
}

export async function stopSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await endSession(db(), authSecret(), token);
  jar.delete({ name: SESSION_COOKIE, path: '/', secure: true });
}
