-- Which businesses there are, which stores they have, and who may sell in which store (docs/architecture/STORES-AND-SELLERS.md).
-- Nothing here is ever deleted: other areas' rows, Medusa and ERPNext keep these ids.
create table registry.businesses (
  id platform.business_id primary key,
  -- What customers and staff read.
  name text not null check (name = btrim(name) and length(name) between 1 and 120),
  -- As it is registered.
  legal_name text check (length(legal_name) between 1 and 200),
  country text not null check (country ~ '^[A-Z]{2}$'),
  -- Suspended: nothing of it is sold, and its people can only look. Closed: it has left.
  status text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  -- Which copy of the platform holds it. There is one.
  cell text not null default 'main',
  made_at timestamptz not null default now(),
  changed_at timestamptz not null default now()
);

create table registry.stores (
  id platform.store_id primary key,
  business platform.business_id not null references registry.businesses,
  -- The shop's short name in the dashboard, in Medusa's orders and in the shop's settings. It never changes.
  key text not null unique check (key ~ '^[a-z0-9-]{1,60}$'),
  name text not null check (name = btrim(name) and length(name) between 1 and 120),
  -- One seller, which is the store's own business, or a marketplace.
  kind text not null default 'single' check (kind in ('single', 'marketplace')),
  status text not null default 'preparing' check (status in ('preparing', 'open', 'paused', 'suspended', 'closed')),
  -- Whether other stores' search may show it.
  found boolean not null default false,
  made_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),
  -- For other tables: whoever names a store with its business names the right one.
  unique (id, business)
);
create index stores_of_business on registry.stores (business);

-- A seller place: one business may sell in one store. There is none before the approval, which is the area `sellers`.
create table registry.places (
  id platform.place_id primary key,
  store platform.store_id not null,
  -- The business that sells. In every store its own business has a place, made with the store.
  business platform.business_id not null references registry.businesses,
  -- The store's business.
  host platform.business_id not null,
  own boolean not null generated always as (business::text = host::text) stored,
  name text not null check (name = btrim(name) and length(name) between 1 and 120),
  -- In the address of the seller's page.
  handle text not null check (handle ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(handle) <= 60),
  -- Paused by the seller, suspended by the store or the platform.
  status text not null default 'active' check (status in ('active', 'paused', 'suspended', 'closed')),
  joined_at timestamptz not null default now(),
  changed_at timestamptz not null default now(),
  foreign key (store, host) references registry.stores (id, business) on update cascade,
  unique (store, business),
  unique (store, handle),
  -- For other tables, as above: a row shared with the store, and one that the seller keeps to itself.
  unique (id, business, host, store),
  unique (id, business)
);
create index places_of_business on registry.places (business);
create index places_of_host on registry.places (host);

-- What a seller pays for selling here, and when it gets its money, from a day on. Rows are only added. The own place has none.
create table registry.terms (
  id bigint generated always as identity primary key,
  place platform.place_id not null,
  business platform.business_id not null,
  host platform.business_id not null,
  store platform.store_id not null,
  -- In UTC, which is also the time in Ghana.
  first_day date not null,
  -- Hundredths of a percent.
  commission integer not null check (commission between 0 and 10000),
  -- Whole minor units, with their currency: an amount for each part, and the least and the most in all.
  fixed bigint not null default 0 check (fixed >= 0),
  least bigint check (least >= 0),
  most bigint check (most >= 0 and most >= coalesce(least, 0)),
  currency text check (currency ~ '^[A-Z]{3}$'),
  -- Whether commission counts on delivery too.
  on_delivery boolean not null default false,
  payout_days integer not null check (payout_days between 0 and 365),
  made_at timestamptz not null default now(),
  check (currency is not null or (fixed = 0 and least is null and most is null)),
  foreign key (place, business, host, store) references registry.places (id, business, host, store) on update cascade
);
create index terms_of_place on registry.terms (place, first_day desc, id desc);

-- What other systems call a business or a store: Medusa's sales channel, ERPNext's company, the dashboard's number.
create table registry.names (
  system text not null check (system ~ '^[a-z]+$'),
  kind text not null check (kind ~ '^[a-z_]+$'),
  theirs text not null check (length(theirs) between 1 and 200),
  business platform.business_id not null references registry.businesses,
  -- Empty when it is the name of the business.
  store platform.store_id,
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  primary key (system, kind, theirs)
);
create unique index one_name_of_store on registry.names (store, system, kind) where store is not null;
create unique index one_name_of_business on registry.names (business, system, kind) where store is null;

-- Who changed what. Lines are only added.
create table registry.history (
  id bigint generated always as identity primary key,
  business platform.business_id not null,
  host platform.business_id,
  store platform.store_id,
  place platform.place_id,
  -- AccessLobby's number of the person, or the name of the program.
  who text not null,
  what text not null,
  at timestamptz not null default now()
);
create index history_of_business on registry.history (business, id);

-- `place` in the places themselves is their id, so their rule is written out.
select platform.wall('registry.terms'), platform.wall('registry.names'), platform.wall('registry.history');
alter table registry.places enable row level security;
create policy wall on registry.places using ((select platform.everywhere()) or ((select platform.the_business()) in (business::text, host::text)
  and ((select platform.the_store()) is null or store::text = (select platform.the_store())) and ((select platform.the_place()) is null or id::text = (select platform.the_place()))));
-- A business is a row of its own.
alter table registry.businesses enable row level security;
create policy wall on registry.businesses using ((select platform.everywhere()) or id::text = (select platform.the_business()));
-- Whoever sells in a store may read its row. Only its business may change it.
alter table registry.stores enable row level security;
create policy wall on registry.stores using ((select platform.everywhere()) or (business::text = (select platform.the_business())
  and ((select platform.the_store()) is null or id::text = (select platform.the_store())) and (select platform.the_place()) is null));
create policy sells_here on registry.stores for select using (exists (select 1 from registry.places p where p.store = stores.id and p.business::text = (select platform.the_business())));
revoke update, delete on registry.history, registry.terms from backend_registry;
revoke delete on registry.businesses, registry.stores, registry.places from backend_registry;
