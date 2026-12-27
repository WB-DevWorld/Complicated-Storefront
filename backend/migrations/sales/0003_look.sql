-- How far the regular look at Medusa has come. One row, from the first look on.
create table sales.look (
  the_one boolean primary key default true check (the_one),
  -- Where the next look begins: every order, and every payment, that changed before this was read.
  orders_until timestamptz not null,
  payments_until timestamptz not null,
  -- Moves only when a look has reached its end. In the middle of one, an order that changed later is still missing.
  complete_until timestamptz,
  finished_at timestamptz
);
