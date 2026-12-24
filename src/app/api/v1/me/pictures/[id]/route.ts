import { api, ApiError, apiUser, readBody } from '@/lib/api';
import { transaction } from '@/lib/db';
import { isJpeg, savePicture } from '@/lib/sync';
import { isProductId } from '@/lib/sync-data';

const MAX_SIZE = 300 * 1024;

export const PUT = (request: Request, { params }: RouteContext<'/api/v1/me/pictures/[id]'>) => api(async () => {
  const user = await apiUser(request);
  const { id } = await params;
  const image = await readBody(request, MAX_SIZE);
  if (request.headers.get('content-type') !== 'image/jpeg' || !isJpeg(image)) throw new ApiError(400, 'Not a JPEG picture');
  if (!isProductId(id) || !(await transaction(t => savePicture(t, user.id, id, image)))) {
    throw new ApiError(404, 'This item is not watched');
  }
  return new Response(null, { status: 204 });
});
