'use client';

import { useActionState } from 'react';
import { changeTarget } from '@/app/item/[id]/actions';
import { text } from '@/lib/text';

export function TargetForm({ id, target }: { id: string; target: number | null }) {
  const [state, action, busy] = useActionState(changeTarget, {});
  return (
    <form className="card form" action={action}>
      <h2>{text.setTarget}</h2>
      <input type="hidden" name="id" value={id} />
      <label>
        {text.targetLabel}
        {/* The key refreshes the field when the saved target changes. */}
        <input key={target} name="target" inputMode="decimal" autoComplete="off" maxLength={12} defaultValue={target?.toFixed(2) ?? ''} />
      </label>
      <p className="problem" role="alert">{state.error}</p>
      <button className="button" type="submit" disabled={busy}>{text.saveTarget}</button>
      <p className="muted" role="status">{state.saved && !busy ? text.targetSaved : text.targetNote}</p>
    </form>
  );
}
