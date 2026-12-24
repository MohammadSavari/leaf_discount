'use server';

import { revalidatePath } from 'next/cache';
import { transaction } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { setTarget } from '@/lib/sync';
import { isProductId, readPriceText } from '@/lib/sync-data';
import { text } from '@/lib/text';

export interface TargetState {
  saved?: boolean;
  error?: string;
}

export async function changeTarget(_: TargetState, form: FormData): Promise<TargetState> {
  const user = await requireUser();
  const id = form.get('id');
  const typed = String(form.get('target') ?? '').trim();
  const target = typed ? readPriceText(typed) : null;
  if (typed && target === null) return { error: text.badPrice };
  if (!isProductId(id) || !(await transaction(t => setTarget(t, user.id, id, target)))) return { error: text.notWatched };
  revalidatePath('/', 'layout');
  return { saved: true };
}
