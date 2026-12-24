'use client';

import { useActionState, useEffect, useState } from 'react';
import { enterAdminCode, enterCode, requestCode } from '@/app/sign-in/actions';
import { text } from '@/lib/text';

function Problem({ children }: { children?: string }) {
  return <p className="problem" role="alert">{children}</p>;
}

// Counts down on the device's own clock, which may differ from the server's.
function ResendButton({ wait, busy }: { wait: number; busy: boolean }) {
  const [seconds, setSeconds] = useState(wait);
  useEffect(() => {
    const end = Date.now() + wait * 1000;
    const timer = setInterval(() => setSeconds(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [wait]);
  return (
    <button className="button" type="submit" disabled={busy || seconds > 0}>
      {seconds ? text.sendAgainIn(seconds) : text.sendAgain}
    </button>
  );
}

export function SignInForm({ intro }: { intro: string }) {
  const [asked, ask, asking] = useActionState(requestCode, {});
  const [entered, enter, entering] = useActionState(enterCode, {});
  const [admin, enterAdmin, enteringAdmin] = useActionState(enterAdminCode, {});
  const [changing, setChanging] = useState(false);
  const email = changing ? undefined : asked.email;

  return (
    <>
      {!email ? (
        <form className="card form" action={form => { setChanging(false); ask(form); }}>
          <p>{intro}</p>
          <label>
            {text.email}
            <input type="email" name="email" autoComplete="email" required maxLength={254} />
          </label>
          <Problem>{asked.error}</Problem>
          <button className="button primary" type="submit" disabled={asking}>{text.sendCode}</button>
        </form>
      ) : (
        <section className="card form">
          <p role="status">{text.codeAsked(email)}</p>
          <form className="form" action={enter}>
            <input type="hidden" name="email" value={email} />
            <label>
              {text.code}
              <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,9}" required maxLength={9} autoFocus />
            </label>
            <Problem>{entered.error}</Problem>
            <button className="button primary" type="submit" disabled={entering}>{text.signIn}</button>
          </form>
          <form className="form" action={ask}>
            <input type="hidden" name="email" value={email} />
            <Problem>{asked.error}</Problem>
            <ResendButton key={asked.answeredAt} wait={asked.wait ?? 0} busy={asking} />
          </form>
          <button className="link" type="button" onClick={() => setChanging(true)}>{text.otherEmail}</button>
        </section>
      )}
      <details className="card filters">
        <summary>{text.adminSignIn}</summary>
        <form className="form" action={enterAdmin}>
          <label>
            {text.adminCode}
            <input type="password" name="code" autoComplete="current-password" required maxLength={300} />
          </label>
          <Problem>{admin.error}</Problem>
          <button className="button primary" type="submit" disabled={enteringAdmin}>{text.signIn}</button>
        </form>
      </details>
    </>
  );
}
