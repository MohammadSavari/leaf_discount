import { answer, api, ApiError, readJson } from '@/lib/api';
import { db } from '@/lib/db';
import { authSecret } from '@/lib/session';
import { connect } from '@/lib/sync';
import { isRecord } from '@/lib/sync-data';

export const POST = (request: Request) => api(async () => {
  const body = await readJson(request, 10_000);
  if (!isRecord(body) || typeof body.code !== 'string' || typeof body.device_name !== 'string') {
    throw new ApiError(400, 'code and device_name are required');
  }
  const device = body.device_name.replace(/\p{C}/gu, '').trim() || 'Browser extension';
  const token = await connect(db(), authSecret(), body.code, device);
  if (!token) throw new ApiError(400, 'The code is wrong or has expired');
  return answer({ token });
});
