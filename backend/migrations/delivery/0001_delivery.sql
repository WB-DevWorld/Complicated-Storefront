-- How goods reach the customer: what each seller offers, and every trip that a carrier makes (docs/architecture/DELIVERIES.md).
-- No name, phone or address of a customer, on purpose: the carrier gets a town and a region, asked for at Medusa in that moment.
create table delivery.options (
  id text primary key check (id ~ '^dlo_'),
  business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  name text not null, description text,
  way text not null check (way in ('pickup', 'standard', 'same-day', 'next-day', 'station', 'rider')),
  -- Regions as the shop's address form names them. Empty: the whole country.
  country text not null check (country ~ '^[A-Z]{2}$'), regions text[] not null default '{}',
  -- Whole minor units. free_from: the basket's goods from which it costs nothing, only in a store with one seller.
  currency text not null check (currency ~ '^[A-Z]{3}$'), price bigint not null check (price >= 0), free_from bigint check (free_from > 0),
  live boolean not null,
  -- asked: Medusa was told. there: Medusa has it so. refused: it won't, and problem says why.
  state text not null default 'asked' check (state in ('asked', 'there', 'refused')), problem text,
  changed_at timestamptz not null default now(),
  foreign key (place, business, host, store) references registry.places (id, business, host, store) on update cascade
);
create index options_of_place on delivery.options (place, id);

-- Who carries a seller's goods. Without a row the seller does, and says so by hand.
create table delivery.carriers (
  place platform.place_id primary key, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null,
  -- Delivery HQ's name for the store. Empty: the seller carries them.
  channel text check (channel <> ''),
  foreign key (place, business, host, store) references registry.places (id, business, host, store) on update cascade
);

-- One booking of a part's goods. Its id is the order's number at the carrier, so news of an earlier trip never counts for a later one.
create table delivery.trips (
  id text primary key check (id ~ '^dlv_'),
  -- Its id in `parts`.
  part text not null, order_id text not null, number integer,
  business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  channel text not null, pickup boolean not null,
  -- [{ line, pieces }]
  lines jsonb not null,
  -- What the customer paid for the delivery of this part. Nothing for a second trip.
  currency text not null, charged bigint not null check (charged >= 0),
  -- asked: to be booked. booked: the carrier has it on record. cancelling: the carrier must hear it. ended: every group has arrived, come back or been cancelled.
  state text not null default 'asked' check (state in ('asked', 'booked', 'cancelling', 'ended')),
  -- The carrier's price, kept before it is accepted, so that asking twice books once.
  quote text, hash text, cost bigint, record text,
  -- In which ways the carrier's price isn't what the customer paid. The trip goes on.
  differs text[] not null default '{}',
  -- What a person must look at, in plain words.
  trouble text,
  asked_at timestamptz not null default now(), booked_at timestamptz, ended_at timestamptz,
  tries integer not null default 0, look_at timestamptz not null default now(),
  unique (id, business, host, store, place),
  foreign key (place, business, host, store) references registry.places (id, business, host, store) on update cascade
);
create index trips_of_part on delivery.trips (part);
create index trips_of_store on delivery.trips (store, asked_at desc, id);
create index trips_to_look on delivery.trips (look_at) where booked_at is not null;

-- What the carrier moves together: one parcel in `parts`.
create table delivery.groups (
  trip text not null, id text not null,
  business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  lines jsonb not null,
  -- The carrier's last word and its time, and whether it wants a person to look.
  status text, at timestamptz, attention boolean not null default false,
  -- The id of the parcel in `parts`, from the moment the carrier has the goods.
  parcel text,
  ended_at timestamptz,
  primary key (trip, id),
  foreign key (trip, business, host, store, place) references delivery.trips (id, business, host, store, place) on update cascade
);

-- Who did what, as in the other areas: the dashboard fetches each line and then says so.
create table delivery.history (
  id bigint generated always as identity primary key,
  shop text not null, staff integer, who text, what text not null, words text not null,
  at timestamptz(3) not null default now()
);

do $$ declare t text; begin
  foreach t in array array['options', 'carriers', 'trips', 'groups'] loop
    perform platform.wall(format('delivery.%I', t)::regclass);
  end loop;
end $$;
alter table delivery.history enable row level security;
create policy wall on delivery.history using ((select platform.everywhere()));
create policy anybody_writes on delivery.history for insert with check (true);
revoke delete on delivery.options, delivery.trips, delivery.groups from backend_delivery;
