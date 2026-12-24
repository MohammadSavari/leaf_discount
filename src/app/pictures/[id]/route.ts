import { db } from '@/lib/db';
import { requireUser } from '@/lib/session';
import { readPicture } from '@/lib/sync';

// Shows a person their own pictures. The address changes with each new picture.
export async function GET(_: Request, { params }: RouteContext<'/pictures/[id]'>) {
  const user = await requireUser();
  const image = await readPicture(db(), user.id, (await params).id);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=604800, immutable' },
  });
}
