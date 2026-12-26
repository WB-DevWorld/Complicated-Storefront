-- What was spent on marketing, as staff wrote it down. An entry is never changed or deleted: a wrong one is taken
-- back and written anew, so that an old report can be explained.
create table marketing.spending (
  -- Made by whoever sends it, so that the same entry sent twice counts once.
  id uuid primary key,
  channel text not null,
  -- The same three words as in the campaign's link, spelled as the shop writes them on an order.
  source text not null,
  medium text,
  name text,
  -- Both days are in it. In UTC, which is also the time in Ghana.
  first_day date not null,
  last_day date not null check (last_day >= first_day),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- Whole minor units. A campaign that cost nothing is written down with 0.
  amount bigint not null check (amount >= 0),
  -- The staff member's number, never a name.
  written_by text not null,
  written_at timestamptz not null default now(),
  taken_back_by text,
  taken_back_at timestamptz,
  check ((taken_back_by is null) = (taken_back_at is null))
);
create index spending_by_day on marketing.spending (channel, first_day, last_day);
