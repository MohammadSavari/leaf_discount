import type { Metadata } from 'next';
import Link from 'next/link';
import { AddPersonForm } from '@/components/add-person-form';
import { listPeople, signupsOpen } from '@/lib/accounts';
import { db } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { text } from '@/lib/text';
import { changeSignups, remove } from './actions';

export const metadata: Metadata = { title: text.admin };

export default async function AdminPage() {
  await requireAdmin();
  const [open, people] = await Promise.all([signupsOpen(db()), listPeople(db())]);

  return (
    <>
      <p><Link className="back" href="/">← {text.back}</Link></p>
      <h1>{text.admin}</h1>

      <section className="card">
        <h2>{text.newUsers}</h2>
        <p><strong>{open ? text.signupsOpen : text.signupsClosed}</strong></p>
        <p className="muted">{open ? text.signupsOpenNote : text.signupsClosedNote}</p>
        <form action={changeSignups}>
          <input type="hidden" name="open" value={open ? 'no' : 'yes'} />
          <button className="button" type="submit">{open ? text.closeSignups : text.openSignups}</button>
        </form>
      </section>

      <section className="card">
        <h2>{text.people}</h2>
        <AddPersonForm />
        {people.length === 0 ? <p className="muted">{text.noPeople}</p> : (
          <ul className="people">
            {people.map(p => (
              <li key={p.email}>
                <p>{p.email}</p>
                <p className="muted">{p.joined ? text.joined : text.notJoined}</p>
                <details>
                  <summary>{text.remove}</summary>
                  <form action={remove}>
                    <input type="hidden" name="email" value={p.email} />
                    <p>{p.joined ? text.removeJoined : text.removeNotJoined}</p>
                    <button className="button" type="submit">{text.confirmRemove(p.email)}</button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
