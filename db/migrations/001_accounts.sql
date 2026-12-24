-- E-mail addresses are always stored in lower case.

-- Only these addresses can sign in.
create table invites (
  email text primary key check (email = lower(email)),
  invited_at timestamptz not null default now()
);

create table users (
  id bigint generated always as identity primary key,
  email text not null unique check (email = lower(email)),
  created_at timestamptz not null default now()
);

-- At most one sign-in code per address. Only its hash is stored.
create table codes (
  email text primary key check (email = lower(email)),
  code_hash bytea not null,
  expires_at timestamptz not null,
  tries smallint not null default 0
);

-- One row per signed-in device. Only the hash of its token is stored.
create table sessions (
  token_hash bytea primary key,
  user_id bigint not null references users on delete cascade,
  device_name text not null,
  last_used_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_user_id on sessions (user_id);

-- Each person's watchlist, settings and profile, saved as one document.
create table user_data (
  user_id bigint primary key references users on delete cascade,
  revision bigint not null default 1,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table issues (
  id bigint generated always as identity primary key,
  user_id bigint not null references users on delete cascade,
  kind text not null,
  message text not null,
  app_version text not null,
  created_at timestamptz not null default now()
);
create index issues_user_id on issues (user_id);
