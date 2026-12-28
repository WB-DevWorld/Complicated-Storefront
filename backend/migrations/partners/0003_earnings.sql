-- What partners earn, who approved it, and what went to ERPNext to be paid (docs/architecture/REFERRALS.md).
-- Nothing in these four tables is ever changed: a mistake is put right by a new row. Only terms go, with a partner of whom nothing was decided yet.
-- A row can't point to a partner, a line or a payment of another shop: the shop is part of each reference.
alter table partners.partners add unique (shop, id);
create table partners.terms (
  id bigint generated always as identity primary key,
  shop text not null,
  partner integer not null,
  foreign key (shop, partner) references partners.partners (shop, id) on delete cascade,
  -- For orders placed on this day (UTC) or later, until newer terms begin.
  from_day date not null,
  -- In hundredths of a percent: 500 is 5%.
  rate integer not null check (rate between 0 and 10000),
  -- So many days after the order was placed it can be approved.
  waiting_days integer not null check (waiting_days between 0 and 365),
  staff integer not null, who text not null,
  at timestamptz(3) not null default now()
);
create index terms_of_partner on partners.terms (partner);

-- One row for what was decided about an order, and one more for each time its amounts changed afterwards. Whole minor units, without tax.
create table partners.lines (
  id bigint generated always as identity primary key,
  shop text not null,
  partner integer not null,
  foreign key (shop, partner) references partners.partners (shop, id) on delete restrict,
  order_id text not null,
  number integer,
  placed_at timestamptz(3) not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- 1, and then 2, 3 … for what changed since. So no order can be approved twice.
  step integer not null check (step > 0),
  -- 'counts': by the rules. 'look' and 'own': a person said yes to one that the rules hold back. 'left': it earns nothing. 'change': more or less than was approved before.
  decision text not null check (decision in ('counts', 'look', 'own', 'left', 'change')),
  -- What this row adds or takes off.
  base bigint not null,
  rate integer not null check (rate between 0 and 10000),
  amount bigint not null,
  staff integer not null, who text not null,
  at timestamptz(3) not null default now(),
  check ((step > 1) = (decision = 'change')), check (decision <> 'left' or (base = 0 and amount = 0)),
  unique (shop, order_id, step),
  unique (shop, id)
);
create index lines_of_partner on partners.lines (partner);

-- What staff handed on to ERPNext, which books and pays it. Here nothing is paid.
create table partners.handed (
  id bigint generated always as identity primary key,
  shop text not null,
  partner integer not null,
  foreign key (shop, partner) references partners.partners (shop, id) on delete restrict,
  currency text not null,
  amount bigint not null check (amount > 0),
  -- ERPNext's number of the document.
  reference text not null,
  staff integer not null, who text not null,
  at timestamptz(3) not null default now(),
  unique (shop, reference),
  unique (shop, id)
);
create index handed_of_partner on partners.handed (partner);
create table partners.handed_lines (
  shop text not null,
  line bigint primary key,
  handed bigint not null,
  foreign key (shop, line) references partners.lines (shop, id),
  foreign key (shop, handed) references partners.handed (shop, id)
);
-- Whose each row is, from the shop's short name (migrations/registry/0002_shops.sql).
select registry.mark('partners.terms', 'shop'), registry.mark('partners.lines', 'shop'), registry.mark('partners.handed', 'shop'), registry.mark('partners.handed_lines', 'shop');
revoke update, delete on partners.terms, partners.lines, partners.handed, partners.handed_lines from backend_partners;
