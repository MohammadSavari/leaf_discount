import Link from 'next/link';
import { text } from '@/lib/text';

export default function NotFound() {
  return (
    <section className="card message">
      <h1>{text.notFoundTitle}</h1>
      <p>{text.notFound}</p>
      <Link className="button" href="/">{text.back}</Link>
    </section>
  );
}
