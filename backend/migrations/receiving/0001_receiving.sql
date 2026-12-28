-- Where a business's money goes (docs/architecture/RECEIVING-ACCOUNTS.md). The whole account number is never here: it
-- goes to the payment service once, and we keep the service's own code for it.
create table receiving.accounts (
  id text primary key check (id ~ '^rcv_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'),
  business platform.business_id not null references registry.businesses,
  -- "main": the platform's own account at the payment service, for our own companies. Nothing is divided then.
  service text not null check (service in ('paystack', 'main')),
  -- What a payment names, such as ACCT_…, and the service's number, by which it lists what it paid out.
  code text not null,
  number text,
  -- Made with a test key: no real money can go there.
  test boolean not null,
  way text check (way in ('bank', 'mobile_money')),
  bank text,
  -- The last digits, for people to know it again.
  last text check (length(last) <= 4),
  -- The name on the account, as the bank gives it. Personal data when a trader uses their own. It is here for one
  -- reason: a person must see whose account it is before money goes there.
  name_there text,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- "look": the name isn't the business's, so the platform looks first. "stopped": nothing is sent there.
  status text not null check (status in ('look', 'usable', 'stopped')),
  made_by text not null,
  made_at timestamptz(3) not null default now(),
  check ((service = 'main') = (code = 'main')),
  unique (id, business)
);
create unique index one_code on receiving.accounts (service, code) where service <> 'main';
create index accounts_of_business on receiving.accounts (business);
select platform.wall('receiving.accounts');

-- Which account counts for which seller place, and from when. A store's own account is that of its own place. Rows are
-- only added; one that waits can be taken back.
create table receiving.choices (
  id bigint generated always as identity primary key,
  business platform.business_id not null,
  place platform.place_id not null,
  account text not null,
  counts_from timestamptz(3) not null,
  asked_by text not null,
  asked_at timestamptz(3) not null default now(),
  taken_back_by text,
  taken_back_at timestamptz(3),
  -- When the others were told that it counts.
  told_at timestamptz(3),
  check ((taken_back_at is null) = (taken_back_by is null)),
  foreign key (place, business) references registry.places (id, business) on update cascade,
  foreign key (account, business) references receiving.accounts (id, business) on update cascade
);
create index choices_of_place on receiving.choices (place, counts_from desc, id desc);
create index choices_to_tell on receiving.choices (counts_from) where told_at is null and taken_back_at is null;
select platform.wall('receiving.choices');

-- Each question to a bank whose account a number is. Few are allowed, because the answer is a person's name.
create table receiving.looks (
  business platform.business_id not null references registry.businesses,
  at timestamptz not null default now()
);
create index looks_of_business on receiving.looks (business, at);
select platform.wall('receiving.looks');

-- Who did what. Lines are only added.
create table receiving.history (
  id bigint generated always as identity primary key,
  business platform.business_id not null,
  place platform.place_id,
  who text not null,
  what text not null,
  at timestamptz(3) not null default now()
);
create index history_of_business on receiving.history (business, id);
select platform.wall('receiving.history');
revoke update, delete on receiving.history from backend_receiving;
revoke delete on receiving.accounts, receiving.choices from backend_receiving;
