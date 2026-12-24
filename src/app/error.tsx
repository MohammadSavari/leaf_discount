'use client';

import { text } from '@/lib/text';

export default function ErrorPage() {
  return (
    <section className="card message" role="alert">
      <h1>{text.errorTitle}</h1>
      <p>{text.error}</p>
      {/* A full reload, because the data has to be loaded again on the server. */}
      <button className="button" type="button" onClick={() => window.location.reload()}>{text.retry}</button>
    </section>
  );
}
