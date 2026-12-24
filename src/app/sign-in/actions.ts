'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { setting } from '../../../db/connect.mts';
import { createCode, forgetCode, readEmail, RESEND_SECONDS, signInAsAdmin, signInWithCode } from '@/lib/accounts';
import { db, transaction } from '@/lib/db';
import { sendCode } from '@/lib/mail';
import { authSecret, startSession } from '@/lib/session';
import { text } from '@/lib/text';

export interface SignInState {
  email?: string; // set once a code was asked for
  wait?: number; // seconds until another code may be asked for
  answeredAt?: number; // tells one answer from the next
  error?: string;
}

const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value.slice(0, 300) : '';
};
const device = async () => (await headers()).get('user-agent') ?? 'Unknown device';

export async function requestCode(_: SignInState, form: FormData): Promise<SignInState> {
  const email = readEmail(form.get('email'));
  if (!email) return { error: text.badEmail };
  const address = (await headers()).get('x-real-ip') ?? 'unknown'; // set by Railway
  const request = await transaction(t => createCode(t, authSecret(), email, address));
  if (request.result === 'limit') return { error: text.tooManyCodes };
  if (request.result === 'wait') return { email, wait: request.seconds, answeredAt: Date.now() };

  // Sent after answering, so the time taken does not show whether the address is registered.
  const { id, code } = request;
  if (code) {
    after(async () => {
      try {
        await sendCode(email, code);
      } catch (error) {
        console.error('A sign-in code was not sent:', error instanceof Error ? error.message : 'unknown error');
        await forgetCode(db(), id);
      }
    });
  }
  return { email, wait: RESEND_SECONDS, answeredAt: Date.now() };
}

export async function enterCode(_: SignInState, form: FormData): Promise<SignInState> {
  const email = readEmail(form.get('email'));
  const code = field(form, 'code').replace(/\s/g, '');
  const token = email && /^\d{6}$/.test(code)
    ? await signInWithCode(db(), authSecret(), email, code, await device())
    : null;
  if (!token) return { error: text.wrongCode };
  await startSession(token);
  redirect('/');
}

export async function enterAdminCode(_: SignInState, form: FormData): Promise<SignInState> {
  const token = await signInAsAdmin(db(), authSecret(), setting('ADMIN_CODE'), field(form, 'code'), await device());
  if (!token) return { error: text.wrongAdminCode };
  await startSession(token);
  redirect('/');
}
