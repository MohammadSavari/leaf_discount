import 'server-only';
import { clean } from './deals';

// Which store is tracked is known only to the server's settings, never the code.
// Without them the site still works, but names no store and links to none.
export const storeName = () => clean(process.env.STORE_NAME);

// The store's origin, such as https://www.example.com. Empty unless it is a valid https address.
export function storeOrigin(): string {
  try {
    const url = new URL(process.env.STORE_URL ?? '');
    return url.protocol === 'https:' ? url.origin : '';
  } catch {
    return '';
  }
}
