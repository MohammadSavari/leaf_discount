import { endSession } from '@/lib/accounts';
import { api, apiUser, bearer } from '@/lib/api';
import { db } from '@/lib/db';
import { authSecret } from '@/lib/session';

export const POST = (request: Request) => api(async () => {
  await apiUser(request);
  await endSession(db(), authSecret(), String(bearer(request)));
  return new Response(null, { status: 204 });
});
