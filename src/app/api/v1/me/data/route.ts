import { answer, api, ApiError, apiUser, readJson } from '@/lib/api';
import { db, transaction } from '@/lib/db';
import { storeOrigin } from '@/lib/store';
import { missingPictures, readData, saveData } from '@/lib/sync';
import { checkData, isRecord } from '@/lib/sync-data';

const MAX_SIZE = 4 * 1024 * 1024;

export const GET = (request: Request) => api(async () => {
  const user = await apiUser(request);
  const { revision, data } = await readData(db(), user.id);
  return answer({ revision, data, missing_pictures: await missingPictures(db(), user.id, data) });
});

export const PUT = (request: Request) => api(async () => {
  const user = await apiUser(request);
  const origin = storeOrigin();
  if (!origin) throw new ApiError(503, 'The website has no STORE_URL setting, so it cannot check links');
  const body = await readJson(request, MAX_SIZE);
  if (!isRecord(body) || !Number.isSafeInteger(body.revision) || Number(body.revision) < 0) {
    throw new ApiError(400, 'revision is required');
  }
  const data = checkData(body.data, origin);
  const revision = await transaction(t => saveData(t, user.id, Number(body.revision), data));
  if (revision === null) throw new ApiError(409, 'The website has newer data');
  return answer({ revision, missing_pictures: await missingPictures(db(), user.id, data) });
});
