import type { Metadata } from 'next';
import Link from 'next/link';
import { ConnectForm } from '@/components/connect-form';
import { db } from '@/lib/db';
import { formatAgo, formatDateTime } from '@/lib/format';
import { requireUser } from '@/lib/session';
import { listDevices, readData } from '@/lib/sync';
import { text } from '@/lib/text';
import { disconnectDevice } from './actions';

export const metadata: Metadata = { title: text.settings };

const Time = ({ at }: { at: number }) => (
  <time dateTime={new Date(at).toISOString()} title={formatDateTime(at)}>{formatAgo(at)}</time>
);

export default async function SettingsPage() {
  const user = await requireUser();
  const [devices, { saved }] = await Promise.all([listDevices(db(), user.id), readData(db(), user.id)]);

  return (
    <>
      <p><Link className="back" href="/">← {text.back}</Link></p>
      <h1>{text.settings}</h1>

      <section className="card">
        <h2>{text.extension}</h2>
        <p>{text.connectIntro}</p>
        <ConnectForm />
      </section>

      <section className="card">
        <h2>{text.connected}</h2>
        <p className="muted">{saved === null ? text.neverSynced : <>{text.lastChange} <Time at={saved} /></>}</p>
        {devices.length === 0 ? <p>{text.noDevices}</p> : (
          <ul className="people">
            {devices.map(d => (
              <li key={d.id}>
                <p>{d.name}</p>
                <p className="muted">{text.lastUsed} <Time at={d.lastUsed} /></p>
                <form action={disconnectDevice}>
                  <input type="hidden" name="device" value={d.id} />
                  <button className="button" type="submit" aria-label={`${text.disconnect} ${d.name}`}>{text.disconnect}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
