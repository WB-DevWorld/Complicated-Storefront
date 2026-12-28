-- Stores that a business opens by itself, and how far each is (docs/architecture/OPENING-A-STORE.md).
create table opening.openings (
  store platform.store_id primary key,
  business platform.business_id not null,
  begun_by text not null,
  begun_at timestamptz(3) not null default now(),
  -- Where its goods are sent from.
  country text not null check (country ~ '^[A-Z]{2}$'),
  city text,
  -- What Medusa calls them, as soon as they are there.
  channel text,
  stock_place text,
  -- The store's publishable key. It opens this store's own channel only, and Medusa makes it to be sent by a shop. No secret.
  token text,
  -- Where customers come back to after paying: the address it opened with. It sends them on if the store has moved since.
  return_to text check (return_to ~ '^https://'),
  -- What Medusa won't make or change and why, until it does: {"key": "…"}.
  stuck jsonb not null default '{}',
  -- Whether customers can pay, as Medusa was told last. Null: never told.
  pays boolean,
  foreign key (store, business) references registry.stores (id, business) on update cascade
);
create index openings_of_business on opening.openings (business);
select platform.wall('opening.openings');
revoke delete on opening.openings from backend_opening;
