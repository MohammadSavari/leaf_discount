import { stopSession } from '@/lib/session';

// An ordinary form post rather than a server action: the full page load clears the
// pages the browser holds in memory, so the back button shows nothing private.
export async function POST() {
  await stopSession();
  return new Response(null, { status: 303, headers: { Location: '/sign-in' } });
}
