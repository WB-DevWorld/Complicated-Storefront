-- In some countries a price may only stand in their own money (docs/architecture/PLANS.md). The platform's owner says how
-- much of it one of the plan's currency is. Rows are only added: the newest counts.
create table plans.rates (
  id bigint generated always as identity primary key,
  -- One of these …
  base text not null check (base ~ '^[A-Z]{3}$'),
  -- … is so many of these.
  currency text not null check (currency ~ '^[A-Z]{3}$' and currency <> base),
  rate numeric(18, 6) not null check (rate > 0),
  said_by text not null,
  said_at timestamptz(3) not null default now()
);
create index rates_newest on plans.rates (base, currency, id desc);
revoke update, delete on plans.rates from backend_plans;

-- By which rate the amount came from the plan's price. Empty: it is the plan's own currency.
alter table plans.charges add column rate numeric(18, 6);
