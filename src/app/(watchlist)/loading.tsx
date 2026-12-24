import { text } from '@/lib/text';

export default function Loading() {
  return <p className="muted" role="status">{text.loading}</p>;
}
