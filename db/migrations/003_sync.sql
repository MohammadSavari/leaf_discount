-- Marks sessions that belong to a connected browser extension rather than a website visitor.
alter table sessions add column extension boolean not null default false;

-- One-time codes that connect an extension. At most one per person; only its hash is stored.
create table connect_codes (
  user_id bigint primary key references users on delete cascade,
  code_hash bytea not null unique,
  expires_at timestamptz not null
);

-- One small JPEG per watched item. Not backed up: the extension sends missing ones again.
create table pictures (
  user_id bigint not null references users on delete cascade,
  product_id text not null,
  image bytea not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
