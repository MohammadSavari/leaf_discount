-- Discounted items the extension saw while its owner browsed, watched or not. Only the
-- latest prices are kept. Not backed up: the extension sends them again when it sees them.
create table deals (
  user_id bigint not null references users on delete cascade,
  product_id text not null,
  name text not null,
  brand text not null,
  href text not null,
  image text not null, -- where the extension can get the picture; empty if unknown
  type text not null check (type in ('sale', 'special')),
  list float8 not null,
  sale float8 not null,
  seen_at timestamptz not null,
  primary key (user_id, product_id)
);
