import type { Database } from '../../db/migrations.mts';
import * as deals from './deals.ts';
import { ACTIVE_DEAL, prunePictures } from './sync.ts';
import { hasBadCharacter, InvalidData, isPrice, isProductId, isRecord, isTime, itemProblem } from './sync-data.ts';
import type { PricePoint } from './watchlist.ts';

// Discounted items the extension saw while browsing. Every function takes the id of the
// signed-in person and touches only their rows. No Next.js here.

export interface FoundDeal {
  id: string;
  name: string;
  brand: string;
  href: string;
  type: deals.DealType;
  list: number | null; // null when it is not discounted any more
  sale: number;
  addedAt: number; // when it was first seen
  seenAt: number;
  history: PricePoint[]; // at least one point, oldest first
  ended: boolean; // seen again without a discount
  discount: number;
}

export interface DealNews {
  deals: {
    id: string; name: string; brand: string; href: string; image: string; type: deals.DealType;
    list: number; sale: number; seenAt: number;
  }[];
  ended: { id: string; seenAt: number; sale: number | null }[]; // seen again without a discount, and its price then
  noPicture: string[]; // the store no longer has these pictures
}

const MAX_BATCH = 1000;
const KEEP_DAYS = 180; // ended deals too, so their history continues when they return
const MAX_DEALS = 40_000;
const MAX_HISTORY = 100;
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
      const { v, id, seenAt } = readId(entry);
      if (v.sale !== undefined && !isPrice(v.sale)) throw new InvalidData('Invalid sale', id);
      return { id, seenAt, sale: v.sale ?? null };
    }),
    noPicture: list(body.no_picture, 'no_picture').filter(isProductId),
  };
  return news;
}

// The history with one more price, without the oldest if it is full.
const longer = (price: string) => `(case when jsonb_array_length(deals.history) >= ${MAX_HISTORY}
  then deals.history - 0 else deals.history end) || ${price}`;
const point = (time: string, price: string) =>
  `jsonb_build_array(jsonb_build_object('t', floor(extract(epoch from ${time}) * 1000)::bigint, 'p', ${price}))`;

// The store can show one item at different prices in different places, so a higher price
// may never have been a rise. If the earlier price is back within 3 days, it is taken out.
const falseRise = `(excluded.sale < deals.sale and (deals.history -> -2 ->> 'p')::float8 = excluded.sale
  and excluded.seen_at - to_timestamp((deals.history -> -1 ->> 't')::float8 / 1000) < interval '3 days')`;

// Must run in a transaction. An older sighting never replaces a newer one, so it does
// not matter which of two computers sends first.
export async function saveDeals(db: Database, userId: string, news: DealNews) {
  await db.query(
    `insert into deals (user_id, product_id, name, brand, href, image, type, list, sale, seen_at, first_seen_at, history)
     select $1, d.id, d.name, d.brand, d.href, d.image, d.type, d.list, d.sale, at, at, ${point('at', 'd.sale')}
     from jsonb_to_recordset($2::text::jsonb) as d(id text, name text, brand text, href text, image text, type text,
       list float8, sale float8, "seenAt" float8), least(to_timestamp(d."seenAt" / 1000), now()) as at
     order by d.id
     on conflict (user_id, product_id) do update set
       name = excluded.name, brand = excluded.brand, href = excluded.href, type = excluded.type,
       image = case when excluded.image = '' then deals.image else excluded.image end,
       history = case when deals.sale = excluded.sale then deals.history when ${falseRise} then deals.history - (-1) else ${longer('excluded.history')} end,
       list = excluded.list, sale = excluded.sale, seen_at = excluded.seen_at, ended = false
     where excluded.seen_at >= deals.seen_at`, [userId, JSON.stringify(news.deals)]);
  await db.query(
    `update deals set ended = true, seen_at = at, sale = coalesce(e.sale, deals.sale),
       history = case when coalesce(e.sale, deals.sale) = deals.sale then deals.history else ${longer(point('at', 'e.sale'))} end
     from jsonb_to_recordset($2::text::jsonb) as e(id text, "seenAt" float8, sale float8),
       least(to_timestamp(e."seenAt" / 1000), now()) as at
     where user_id = $1 and product_id = e.id and seen_at <= at`, [userId, JSON.stringify(news.ended)]);
  await db.query("update deals set image = '' where user_id = $1 and product_id = any($2::text[])", [userId, news.noPicture]);
  await db.query(
    `delete from deals where user_id = $1 and (seen_at < now() - $2 * interval '1 day' or product_id in
       (select product_id from deals where user_id = $1 order by seen_at desc, product_id offset $3))`,
    [userId, KEEP_DAYS, MAX_DEALS]);
  await prunePictures(db, userId);
}

async function readDeals(db: Database, userId: string, where: string, values: unknown[] = []): Promise<FoundDeal[]> {
  const { rows } = await db.query(
    `select product_id as id, name, brand, href, type, sale, history, ended,
       case when list > sale then list end as list,
       floor(extract(epoch from first_seen_at) * 1000)::float8 as "addedAt",
       floor(extract(epoch from seen_at) * 1000)::float8 as "seenAt"
     from deals where user_id = $1 and ${where}`, [userId, ...values]);
  return (rows as unknown as Omit<FoundDeal, 'discount'>[]).map(d => ({ ...d, discount: deals.discount(d.list, d.sale) }));
}

export const listDeals = (db: Database, userId: string) => readDeals(db, userId, ACTIVE_DEAL);

// One deal, even if it has ended.
export const findDeal = async (db: Database, userId: string, productId: string) =>
  (await readDeals(db, userId, 'product_id = $2', [productId]))[0] ?? null;

// Deals whose price has changed, ended and old ones too.
export const listChangedDeals = (db: Database, userId: string) =>
  readDeals(db, userId, 'jsonb_array_length(history) > 1');

// The next few deals without a picture, the biggest discounts first. The extension gets
// them slowly, so it is never given the whole list.
export async function missingDealPictures(db: Database, userId: string): Promise<{ id: string; image: string }[]> {
  const { rows } = await db.query(
    `select product_id as id, image from deals d
     where user_id = $1 and image <> '' and ${ACTIVE_DEAL}
       and not exists (select 1 from pictures p where p.user_id = d.user_id and p.product_id = d.product_id)
       and (select count(*) from pictures where user_id = $1) < $2
     order by sale / list, product_id limit $3`, [userId, MAX_PICTURES, PICTURES_PER_ANSWER]);
  return rows as unknown as { id: string; image: string }[];
}
