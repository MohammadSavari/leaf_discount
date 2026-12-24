'use client';

import { useActionState } from 'react';
import { newConnectCode } from '@/app/settings/actions';
import { text } from '@/lib/text';

export function ConnectForm() {
  const [state, action, busy] = useActionState<{ code?: string }>(newConnectCode, {});
  return (
    <form className="form" action={action}>
      <div role="status">
        {state.code && (
          <>
            <p className="connect-code">{state.code}</p>
            <p className="muted">{text.connectNote}</p>
          </>
        )}
      </div>
      <button className={state.code ? 'button' : 'button primary'} type="submit" disabled={busy}>
        {state.code ? text.anotherCode : text.showCode}
      </button>
    </form>
  );
}
