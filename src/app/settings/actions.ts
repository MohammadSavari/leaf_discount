'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { authSecret, requireUser } from '@/lib/session';
import { createConnectCode, disconnect } from '@/lib/sync';

export async function newConnectCode(): Promise<{ code: string }> {
  const user = await requireUser();
  return { code: await createConnectCode(db(), authSecret(), user.id) };
}

export async function disconnectDevice(form: FormData) {
  const user = await requireUser();
  await disconnect(db(), user.id, String(form.get('device')));
  revalidatePath('/settings');
}
