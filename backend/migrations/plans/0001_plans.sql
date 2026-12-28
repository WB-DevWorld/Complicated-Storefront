-- What a store may use and what it pays for that (docs/architecture/PLANS.md). No price is written in the code: the
-- platform's owner types them. Amounts are whole minor units of the currency, percentages hundredths of a percent.
create table plans.plans (
  id text primary key check (id ~ '^pln_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'),
  name text not null check (name <> ''),
  -- What it is for, in one or two sentences that businesses read.
  words text not null default '',
  -- A business may choose it by itself. Otherwise only the platform gives it.
  offered boolean not null default false,
  sort int not null default 0,
  made_at timestamptz(3) not null default now()
);

-- What a plan costs and allows. Rows are only added: a store keeps the row that it chose, so a new price never reaches
-- somebody who agreed to the old one.
create table plans.terms (
  id bigint generated always as identity primary key,
  plan text not null references plans.plans,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- For each month.
  price bigint not null check (price >= 0),
  -- What the platform takes from each sale.
  percent int not null check (percent between 0 and 10000),
  fixed bigint not null check (fixed >= 0),
  trial_days int not null check (trial_days between 0 and 366),
  -- After the free days, so many months cost only this. Once for each business, like the free days.
  intro_months int not null default 0 check (intro_months between 0 and 12),
  intro_price bigint not null default 0 check (intro_price between 0 and price),
  marketplace boolean not null,
  -- {"products": 100, "people": null, …}: null is no limit.
  limits jsonb not null,
  made_by text not null,
  made_at timestamptz(3) not null default now()
);
create index terms_of_plan on plans.terms (plan, id desc);

-- Which terms count for a store, and from when. Rows are only added; one that waits can be taken back.
create table plans.held (
  id bigint generated always as identity primary key,
  business platform.business_id not null,
  store platform.store_id not null,
  terms bigint not null references plans.terms,
  counts_from timestamptz(3) not null,
  -- The first day of the first month to pay. Later than counts_from while the store tries it.
  pays_from date not null,
  -- So many months from pays_from cost the plan's lower first price.
  intro_months int not null default 0 check (intro_months between 0 and 12),
  -- It used up the free days and the lower first price that a business has once.
  trial boolean not null,
  chosen_by text not null,
  chosen_at timestamptz(3) not null default now(),
  taken_back_at timestamptz(3),
  -- When the others were told that it counts.
  told_at timestamptz(3),
  foreign key (store, business) references registry.stores (id, business) on update cascade
);
create index held_of_store on plans.held (store, counts_from desc, id desc);
create index held_of_business on plans.held (business);
create index held_to_tell on plans.held (counts_from) where told_at is null and taken_back_at is null;
select platform.wall('plans.held');

-- What a store owes for a month.
create table plans.charges (
  id text primary key check (id ~ '^chg_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'),
  business platform.business_id not null,
  store platform.store_id not null,
  terms bigint not null references plans.terms,
  first_day date not null,
  -- The first day that it no longer covers.
  until date not null check (until > first_day),
  amount bigint not null check (amount > 0),
  currency text not null,
  -- Only tried: nobody owes this.
  test boolean not null,
  status text not null default 'open' check (status in ('open', 'paid', 'waived')),
  -- Who said so, and the payment's number or the reason.
  settled_by text,
  settled_why text,
  settled_at timestamptz(3),
  made_at timestamptz(3) not null default now(),
  check ((status = 'open') = (settled_at is null)),
  unique (store, first_day, test),
  foreign key (store, business) references registry.stores (id, business) on update cascade
);
create index charges_of_business on plans.charges (business);
select platform.wall('plans.charges');
revoke update, delete on plans.terms from backend_plans;
revoke delete on plans.plans, plans.held, plans.charges from backend_plans;
