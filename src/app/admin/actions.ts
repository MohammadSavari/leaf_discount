'use server';

import { revalidatePath } from 'next/cache';
import { addPerson, readEmail, removePerson, setSignupsOpen } from '@/lib/accounts';
import { db, transaction } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { text } from '@/lib/text';

export async function changeSignups(form: FormData) {
  await requireAdmin();
  await setSignupsOpen(db(), form.get('open') === 'yes');
  revalidatePath('/admin');
}

export async function add(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  await requireAdmin();
  const email = readEmail(form.get('email'));
  if (!email) return { error: text.badEmail };
  await addPerson(db(), email);
  revalidatePath('/admin');
  return {};
}

export async function remove(form: FormData) {
  await requireAdmin();
  const email = readEmail(form.get('email'));
  if (email) await transaction(t => removePerson(t, email));
  revalidatePath('/admin');
}
