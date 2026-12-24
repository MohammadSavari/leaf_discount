-- Every price seen for a deal, as [{"t": milliseconds, "p": price}], oldest first. A point
-- is added only when the price changes. Deals that ended are kept, but hidden, so their
-- history continues when they return.
alter table deals
  add column history jsonb,
  add column first_seen_at timestamptz,
  add column ended boolean not null default false;
update deals set
  history = jsonb_build_array(jsonb_build_object('t', floor(extract(epoch from seen_at) * 1000)::bigint, 'p', sale)),
  first_seen_at = seen_at;
alter table deals
  alter column history set not null,
  alter column first_seen_at set not null;
