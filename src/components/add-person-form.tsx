'use client';

import { useActionState } from 'react';
import { add } from '@/app/admin/actions';
import { text } from '@/lib/text';

export function AddPersonForm() {
  const [state, action, busy] = useActionState(add, {});
  return (
    <form className="form" action={action}>
      <label>
        {text.email}
        <input type="email" name="email" autoComplete="off" required maxLength={254} />
      </label>
      <p className="problem" role="alert">{state.error}</p>
      <button className="button primary" type="submit" disabled={busy}>{text.register}</button>
    </form>
  );
}
