-- What Medusa said about the goods of a sales channel when it was last asked. Medusa stays the owner: nobody sells by this.
create table stock.channels (
  channel text primary key,
  -- When somebody last asked about it. One that nobody asks about any more is no longer read.
  asked_at timestamptz not null default now(),
  -- When the next look is due. A new one is due at once.
  due_at timestamptz not null default now(),
  -- When the last whole look began. Null: never read to its end.
  read_at timestamptz
);

-- One line for each kind of a product, and one with an empty variant for a product that has none.
create table stock.variants (
  channel text not null references stock.channels on delete cascade,
  product text not null,
  variant text not null default '',
  title text not null,
  handle text,
  on_sale boolean not null,
  made_at timestamptz not null,
  categories text[] not null,
  variant_title text,
  sku text,
  -- Whether Medusa counts this kind at all, and whether it is sold when there is none.
  counted boolean not null,
  backorder boolean not null,
  -- Whether a count was entered at a place that this channel sells from.
  placed boolean not null,
  -- What a customer can have now. Null when it isn't counted.
  available bigint check (available >= 0),
  -- The first day we saw it, and whether anybody could buy it at any look since.
  first_day date not null,
  seen_in_stock boolean not null,
  primary key (channel, product, variant)
);

-- The days with a whole look.
create table stock.days (
  channel text not null references stock.channels on delete cascade,
  day date not null,
  primary key (channel, day)
);
-- Only the days on which a kind could be bought at no look. Everything else would be a line a day for each kind that says nothing.
create table stock.out_days (
  channel text not null references stock.channels on delete cascade,
  variant text not null,
  day date not null,
  primary key (channel, variant, day)
);
create index out_days_by_day on stock.out_days (channel, day);

-- Whose each row is, from its sales channel (migrations/registry/0002_shops.sql). Empty while nobody has said whose the channel is.
select registry.mark('stock.channels', 'channel');
select registry.mark('stock.variants', 'channel');
select registry.mark('stock.days', 'channel');
select registry.mark('stock.out_days', 'channel');
