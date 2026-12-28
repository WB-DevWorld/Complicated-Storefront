-- What a person may do for a business. The person is AccessLobby's number for them, and nothing else about them is here.
create table registry.people (
  id bigint generated always as identity primary key,
  person text not null check (person ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'),
  business platform.business_id not null references registry.businesses,
  -- Neither: the whole business, with all its stores and places. One of them: only there.
  store platform.store_id,
  place platform.place_id,
  -- An owner may do everything there. Everybody else what is in the list, with the names of src/registry/rights.ts.
  owner boolean not null default false,
  rights text[] not null default '{}',
  -- Counts until this day is over (UTC). Empty: no end.
  last_day date,
  given_by text not null,
  given_at timestamptz not null default now(),
  check (store is null or place is null),
  check (not owner or (rights = '{}' and last_day is null)),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  foreign key (place, business) references registry.places (id, business) on update cascade,
  unique nulls not distinct (person, business, store, place)
);
create index people_of_business on registry.people (business);
select platform.wall('registry.people');

-- The platform's own staff, who reach every business. Its owner is a setting of the server (OWNER_PERSON_ID).
create table registry.staff (
  person text primary key check (person ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'),
  -- None: no longer staff. The row stays, with who decided it.
  rights text[] not null,
  last_day date,
  given_by text not null,
  given_at timestamptz not null default now()
);
-- No business ever sees who they are.
revoke delete on registry.staff from backend_registry;
alter table registry.staff enable row level security;
create policy wall on registry.staff using ((select platform.everywhere()));

-- How much a new seller may do in this store: offers shown, and orders not yet delivered. Empty: no limit. Until then, and after it no limit.
alter table registry.places add column most_offers integer check (most_offers >= 0), add column most_orders integer check (most_orders >= 0), add column limits_until timestamptz;
