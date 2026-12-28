-- What each seller has to do with an order: its goods, delivery, returns and refunds (docs/architecture/ORDER-PARTS.md).
-- Medusa owns the order and every movement of money and goods. These rows say whose each of them is.
-- No name, phone or address of a customer, on purpose: they are asked for at Medusa when somebody may see them.
create table parts.orders (
  -- Medusa's own number.
  id text primary key,
  number integer,
  business platform.business_id not null,
  store platform.store_id not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- What the customer was charged, as it was when the order was placed: Medusa lowers its own total after a refund.
  total bigint not null check (total >= 0),
  test boolean not null,
  -- The ledger's answer: who gets what. It is handed back unchanged when the order is paid. Empty when the order costs nothing.
  division jsonb,
  placed_at timestamptz not null, paid_at timestamptz, cancelled_at timestamptz,
  -- Read from Medusa last, and again while anything is open.
  seen_at timestamptz not null default now(),
  -- Something that a person must look at, in plain words. The order goes on as far as it can.
  trouble text,
  foreign key (store, business) references registry.stores (id, business) on update cascade
);
create index orders_by_look on parts.orders (seen_at);
create index orders_in_trouble on parts.orders (store) where trouble is not null;

-- How a payment is divided, asked by Medusa when it begins. Kept as it was answered: terms may change before the order comes.
create table parts.quotes (
  -- Paystack knows the payment as "core-" and this.
  id uuid primary key default gen_random_uuid(),
  session text not null,
  business platform.business_id not null, store platform.store_id not null,
  currency text not null, total bigint not null check (total > 0), test boolean not null,
  -- The ledger's answer. The ids of its parts become those of the order's.
  division jsonb not null,
  asked_at timestamptz not null default now(),
  -- The order it became.
  order_id text unique references parts.orders,
  foreign key (store, business) references registry.stores (id, business) on update cascade
);
create index quotes_unused on parts.quotes (asked_at) where order_id is null;

create table parts.parts (
  id text primary key check (id ~ '^prt_'),
  order_id text not null references parts.orders, number integer,
  business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  currency text not null, placed_at timestamptz not null,
  -- As the order's. The seller can't read that one.
  test boolean not null,
  -- With their tax inside, after discounts. The parts of an order add up to its total.
  goods bigint not null check (goods >= 0), goods_tax bigint not null check (goods_tax between 0 and goods),
  delivery bigint not null check (delivery >= 0), delivery_tax bigint not null check (delivery_tax between 0 and delivery),
  -- Medusa's number of the chosen way of delivery.
  delivery_option text, delivery_name text,
  -- What the ledger said of it when the order was placed: commission, share and terms. New terms never change it.
  division jsonb,
  -- waiting: not paid yet. ready: paid, to be sent. sent, delivered: all of it. closed: too late to return, and nothing is open.
  state text not null default 'waiting' check (state in ('waiting', 'ready', 'sent', 'delivered', 'closed', 'cancelled')),
  paid_at timestamptz, sent_at timestamptz, delivered_at timestamptz, closed_at timestamptz, cancelled_at timestamptz,
  return_days integer not null check (return_days between 0 and 365),
  unique (order_id, place),
  -- For the tables below: whoever names a part names the right business.
  unique (id, business, host, store, place),
  foreign key (place, business, host, store) references registry.places (id, business, host, store) on update cascade
);
create index parts_of_place on parts.parts (place, placed_at desc, id);
create index parts_of_store on parts.parts (store, placed_at desc, id);
create index parts_to_close on parts.parts (delivered_at) where state = 'delivered';

create table parts.lines (
  -- Medusa's own number.
  id text primary key,
  part text not null, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  product text, variant text, title text not null,
  pieces integer not null check (pieces > 0),
  total bigint not null check (total >= 0), tax bigint not null check (tax between 0 and total),
  foreign key (part, business, host, store, place) references parts.parts (id, business, host, store, place) on update cascade
);
create index lines_of_part on parts.lines (part);

create table parts.parcels (
  id text primary key check (id ~ '^pcl_'),
  part text not null, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  -- [{ line, pieces }]
  lines jsonb not null,
  carrier text, tracking text,
  -- Medusa's number. Empty until Medusa has it.
  medusa text,
  asked_at timestamptz not null default now(), sent_at timestamptz, delivered_at timestamptz, cancelled_at timestamptz,
  -- When it arrived, as somebody said. It counts once Medusa has it too.
  arrived_at timestamptz,
  -- It couldn't be handed over and is with the seller again. Its pieces count as not sent, until it goes out once more.
  back_at timestamptz, back_why text,
  -- The asking area's own name for it, so that asking twice makes one.
  from_key text,
  -- Why Medusa won't have it.
  problem text,
  -- One made by hand in Medusa may hold goods of several sellers.
  unique (medusa, part), unique (part, from_key),
  foreign key (part, business, host, store, place) references parts.parts (id, business, host, store, place) on update cascade
);
create index parcels_of_part on parts.parcels (part);

create table parts.returns (
  id text primary key check (id ~ '^rtn_'),
  part text not null, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  lines jsonb not null,
  reason text not null check (reason in ('mind', 'faulty', 'wrong', 'damaged', 'other')),
  -- received: the goods are back and the money is on its way. settled: it went back.
  state text not null default 'asked' check (state in ('asked', 'agreed', 'refused', 'received', 'settled', 'withdrawn')),
  -- What the customer is told when it is refused.
  answer text,
  asked_at timestamptz not null default now(), decided_at timestamptz, received_at timestamptz, ended_at timestamptz,
  foreign key (part, business, host, store, place) references parts.parts (id, business, host, store, place) on update cascade
);
create index returns_of_part on parts.returns (part);

create table parts.refunds (
  id text primary key check (id ~ '^rfd_'),
  part text not null, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  -- With tax inside. tax: how much of both it is, known when it is done.
  goods bigint not null check (goods >= 0), delivery bigint not null check (delivery >= 0), tax bigint check (tax between 0 and goods + delivery),
  -- [{ line, pieces, amount }] when it is for certain pieces.
  lines jsonb not null default '[]',
  -- medusa: somebody paid it back there, not here.
  why text not null check (why in ('return', 'not-sent', 'goodwill', 'dispute', 'medusa')),
  return_id text references parts.returns,
  -- asked: Medusa was told. done: Medusa says the money went back. refused: it did not, and problem says why.
  state text not null default 'asked' check (state in ('asked', 'done', 'refused')),
  medusa text unique, problem text,
  asked_at timestamptz not null default now(), done_at timestamptz,
  check (goods + delivery > 0), check ((state = 'done') = (tax is not null)),
  foreign key (part, business, host, store, place) references parts.parts (id, business, host, store, place) on update cascade
);
create index refunds_of_part on parts.refunds (part);

-- Paid back in Medusa itself, in an order of several sellers. Nobody knows whose it is until a person says so.
create table parts.loose_refunds (
  -- Medusa's number.
  id text primary key,
  order_id text not null references parts.orders,
  business platform.business_id not null, store platform.store_id not null,
  amount bigint not null check (amount > 0), at timestamptz not null,
  settled_at timestamptz,
  foreign key (store, business) references registry.stores (id, business) on update cascade
);
create index loose_refunds_of_order on parts.loose_refunds (order_id);

-- Why a part's money must wait: 'return', or what another area names, such as 'dispute'.
create table parts.holds (
  part text not null, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  why text not null check (why ~ '^[a-z_-]{1,60}$'), since timestamptz not null default now(),
  primary key (part, why),
  foreign key (part, business, host, store, place) references parts.parts (id, business, host, store, place) on update cascade
);

-- How many days after delivery goods may come back in a store. 14 where there is no row. New orders take a new number.
create table parts.rules (
  store platform.store_id primary key, business platform.business_id not null,
  return_days integer not null check (return_days between 0 and 365),
  foreign key (store, business) references registry.stores (id, business) on update cascade
);

-- How far the orders have been read that were placed before this area was switched on. One row.
create table parts.reach (the_one boolean primary key default true check (the_one), placed_at text, id text, complete_at timestamptz);

-- Who did what, as in the other areas: the dashboard fetches each line and then says so.
create table parts.history (
  id bigint generated always as identity primary key,
  shop text not null, staff integer, who text, what text not null, words text not null,
  at timestamptz(3) not null default now()
);

do $$ declare t text; begin
  foreach t in array array['orders', 'quotes', 'parts', 'lines', 'parcels', 'returns', 'refunds', 'loose_refunds', 'holds', 'rules'] loop
    perform platform.wall(format('parts.%I', t)::regclass);
  end loop;
end $$;
-- Only the platform's own work reads these. A line of the history is written with anybody's change.
alter table parts.reach enable row level security;
create policy wall on parts.reach using ((select platform.everywhere()));
alter table parts.history enable row level security;
create policy wall on parts.history using ((select platform.everywhere()));
create policy anybody_writes on parts.history for insert with check (true);
revoke delete on parts.orders, parts.quotes, parts.parts, parts.lines, parts.parcels, parts.returns, parts.refunds, parts.loose_refunds from backend_parts;
grant delete on parts.quotes to backend_parts;
