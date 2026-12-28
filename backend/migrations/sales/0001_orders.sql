-- Facts about orders, copied from Medusa to count with. Medusa owns them; every row can be read there again.
-- No name, email, phone or address, on purpose.
create table sales.orders (
  id text primary key,
  channel text not null,
  -- The shop's short name, as the shop writes it on the order. Empty when the order says none.
  shop text,
  placed_at timestamptz not null,
  -- ERPNext books each currency by itself, and so do we.
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  cancelled boolean not null,
  -- Whole minor units. Goods and delivery are after discounts and without tax.
  goods bigint not null,
  delivery bigint not null,
  tax bigint not null,
  discount bigint not null,
  total bigint not null,
  paid bigint not null,
  refunded bigint not null,
  referral_code text,
  referral_at timestamptz,
  read_at timestamptz not null
);
create index orders_by_day on sales.orders (channel, placed_at);

-- Each notice counts once, however often Medusa sends it.
create table sales.notices (
  id text primary key,
  topic text not null,
  order_id text not null,
  came_at timestamptz not null default now()
);
