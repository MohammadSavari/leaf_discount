-- The admin signs in with the admin code, so needs no e-mail address. There is only one.
alter table users
  alter column email drop not null,
  add column is_admin boolean not null default false,
  add check (is_admin or email is not null);
create unique index users_one_admin on users (is_admin) where is_admin;

-- Settings for the whole site: at most one row. Without it, sign-ups are closed.
create table settings (
  only_row boolean primary key default true check (only_row),
  signups_open boolean not null default false
);

-- Keep a day of codes per address, to limit how many are sent.
alter table codes drop constraint codes_pkey;
alter table codes
  add column id bigint generated always as identity primary key,
  add column network bytea not null, -- keyed hash of the network address that asked
  add column created_at timestamptz not null default now(),
  add column used boolean not null default false,
  alter column code_hash drop not null; -- empty when the address may not sign in
create index codes_email on codes (email, created_at);
