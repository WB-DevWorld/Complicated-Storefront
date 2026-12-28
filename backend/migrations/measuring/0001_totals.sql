-- The way from a visit to an order: one number for each shop, day, country and name. Nothing here is about a person.
create table measuring.totals (
  -- The shop's short name, which never changes once the shop was public.
  shop text not null,
  -- In UTC, which is also the time in Ghana.
  day date not null,
  -- Empty for the page where people choose a country.
  country text not null default '',
  kind text not null check (kind in ('step', 'source', 'words', 'sold', 'reads', 'landed', 'led')),
  name text not null,
  -- What the dashboard had counted before it asked here. It is set and never added to, so it can come again.
  carried boolean not null default false,
  count bigint not null check (count >= 0),
  primary key (shop, day, country, kind, name, carried)
);
create index totals_to_clean on measuring.totals (day) where kind = 'words';

-- A batch counts once, however often it comes.
create table measuring.batches (
  batch uuid primary key,
  came_at timestamptz not null default now()
);
create index batches_by_age on measuring.batches (came_at);
