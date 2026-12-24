import { answer, api, ApiError, apiUser, readJson } from '@/lib/api';
import { db, transaction } from '@/lib/db';
import { checkDeals, missingDealPictures, saveDeals } from '@/lib/found-deals';
import { storeOrigin } from '@/lib/store';

const MAX_SIZE = 4 * 1024 * 1024;

export const POST = (request: Request) => api(async () => {
  const user = await apiUser(request);
  const origin = storeOrigin();
  if (!origin) throw new ApiError(503, 'The website has no STORE_URL setting, so it cannot check links');
  const news = checkDeals(await readJson(request, MAX_SIZE), origin);
  await transaction(t => saveDeals(t, user.id, news));
  return answer({ missing_pictures: await missingDealPictures(db(), user.id) });
});
