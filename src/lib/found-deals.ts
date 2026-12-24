import type { Database } from '../../db/migrations.mts';
import * as deals from './deals.ts';
import { prunePictures } from './sync.ts';
import { hasBadCharacter, InvalidData, isPrice, isProductId, isRecord, isTime, itemProblem } from './sync-data.ts';

// Discounted items the extension saw while browsing. Every function takes the id of the
// signed-in person and touches only their rows. No Next.js here.

export interface FoundDeal {
  id: string;
  name: string;
  brand: string;
  href: string;
  type: deals.DealType;
  list: number;
  sale: number;
  seenAt: number;
  discount: number;
}

export interface DealNews {
  deals: (Omit<FoundDeal, 'discount'> & { image: string })[];
  ended: { id: string; seenAt: number }[]; // seen again without a discount
  noPicture: string[]; // the store no longer has these pictures
}

const MAX_BATCH = 1000;
const KEEP_DAYS = 30;
const MAX_DEALS = 10_000;
const MAX_PICTURES = 5000; // about 100 MB per person
const PICTURES_PER_ANSWER = 30;

const list = (v: unknown, name: string): unknown[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > MAX_BATCH) throw new InvalidData(`${name} must be a list of at most ${MAX_BATCH}`);
  return v;
};

// Refuses everything if one thing is wrong, and names the item.
export function checkDeals(body: unknown, origin: string): DealNews {
  if (!isRecord(body)) throw new InvalidData('deals is required');
  const ids = new Set<string>();
  const readId = (v: unknown) => {
    if (!isRecord(v) || !isProductId(v.id)) throw new InvalidData('An item has no valid id');
    if (ids.has(v.id)) throw new InvalidData('This item appears twice', v.id);
    ids.add(v.id);
    if (!isTime(v.seenAt)) throw new InvalidData('Invalid seenAt', v.id);
    return { v, id: v.id, seenAt: v.seenAt };
  };
  const news: DealNews = {
    deals: list(body.deals, 'deals').map(entry => {
      const { v, id, seenAt } = readId(entry);
      const field = itemProblem(v, id, origin)
        ?? (v.type !== 'sale' && v.type !== 'special' ? 'type' : null)
        ?? (!isPrice(v.sale) ? 'sale' : null)
        ?? (!isPrice(v.list) || v.list <= Number(v.sale) ? 'list' : null);
      if (field) throw new InvalidData(`Invalid ${field}`, id);
      if (hasBadCharacter(v)) throw new InvalidData('The data contains an invalid character', id);
      return {
        id, seenAt, name: v.name as string, brand: v.brand as string, href: deals.safeHref(v.href as string, origin),
        image: (v.image as string | null | undefined) ?? '', type: v.type as deals.DealType,
        list: v.list as number, sale: v.sale as number,
      };
    }),
    ended: list(body.ended, 'ended').map(entry => {
      const { id, seenAt } = readId(entry);
      return { id, seenAt };
    }),
    noPicture: list(body.no_picture, 'no_picture').filter(isProductId),
  };
  return news;
}

// Must run in a transaction. An older sighting never replaces a newer one, so it does
// not matter which of two computers sends first.
export async function saveDeals(db: Database, userId: string, news: DealNews) {
  await db.query(
    `insert into deals (user_id, product_id, name, brand, href, image, type, list, sale, seen_at)
     select $1, d.id, d.name, d.brand, d.href, d.image, d.type, d.list, d.sale, least(to_timestamp(d."seenAt" / 1000), now())
     from jsonb_to_recordset($2::text::jsonb) as d(id text, name text, brand text, href text, image text, type text,
       list float8, sale float8, "seenAt" float8)
     order by d.id
     on conflict (user_id, product_id) do update set
       name = excluded.name, brand = excluded.brand, href = excluded.href, type = excluded.type,
       image = case when excluded.image = '' then deals.image else excluded.image end,
       list = excluded.list, sale = excluded.sale, seen_at = excluded.seen_at
     where excluded.seen_at >= deals.seen_at`, [userId, JSON.stringify(news.deals)]);
  await db.query(
    `delete from deals using jsonb_to_recordset($2::text::jsonb) as e(id text, "seenAt" float8)
     where user_id = $1 and product_id = e.id and seen_at <= to_timestamp(e."seenAt" / 1000)`, [userId, JSON.stringify(news.ended)]);
  await db.query("update deals set image = '' where user_id = $1 and product_id = any($2::text[])", [userId, news.noPicture]);
  await db.query(
    `delete from deals where user_id = $1 and (seen_at < now() - $2 * interval '1 day' or product_id in
       (select product_id from deals where user_id = $1 order by seen_at desc, product_id offset $3))`,
    [userId, KEEP_DAYS, MAX_DEALS]);
  await prunePictures(db, userId);
}

export async function listDeals(db: Database, userId: string): Promise<FoundDeal[]> {
  const { rows } = await db.query(
    `select product_id as id, name, brand, href, type, list, sale, floor(extract(epoch from seen_at) * 1000)::float8 as "seenAt"
     from deals where user_id = $1 and seen_at >= now() - $2 * interval '1 day'`, [userId, KEEP_DAYS]);
  return (rows as unknown as Omit<FoundDeal, 'discount'>[]).map(d => ({ ...d, discount: deals.discount(d.list, d.sale) }));
}

// The next few deals without a picture, the biggest discounts first. The extension gets
// them slowly, so it is never given the whole list.
export async function missingDealPictures(db: Database, userId: string): Promise<{ id: string; image: string }[]> {
  const { rows } = await db.query(
    `select product_id as id, image from deals d
     where user_id = $1 and image <> ''
       and not exists (select 1 from pictures p where p.user_id = d.user_id and p.product_id = d.product_id)
       and (select count(*) from pictures where user_id = $1) < $2
     order by sale / list, product_id limit $3`, [userId, MAX_PICTURES, PICTURES_PER_ANSWER]);
  return rows as unknown as { id: string; image: string }[];
}
