-- What each seller, store and the platform earned and owe (docs/architecture/SELLER-LEDGER.md).
-- business: whose row it is. host: the business that owns the store, which may see it too. What was booked stays with
-- these businesses, also when a store is sold one day, so nothing here follows a change in the registry.

-- How a store's money is handled, from a moment on. The newest row counts. A payment keeps a copy of what counted for it.
create table ledger.rules (
  id bigint generated always as identity primary key,
  business platform.business_id not null, store platform.store_id not null references registry.stores,
  rules jsonb not null,
  written_by text not null, written_at timestamptz not null default now()
);
create index rules_by_store on ledger.rules (store, id desc);

create table ledger.payments (
  -- Medusa's number of the order. An order is paid as a whole, once.
  order_id text primary key,
  -- Paystack's reference. Empty when no money went through Paystack.
  reference text unique,
  business platform.business_id not null, store platform.store_id not null references registry.stores,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  amount bigint not null check (amount > 0),
  test boolean not null,
  paid_at timestamptz not null,
  -- Exactly what we were told, to explain every figure later and to notice when the same order is told differently.
  said jsonb not null,
  -- From the comparison with Paystack: its own number of the payment, and its fee.
  paystack_id bigint, fee bigint check (fee >= 0)
);
create index payments_by_day on ledger.payments (paid_at);

create table ledger.parts (
  part text primary key,
  order_id text not null references ledger.payments,
  place platform.place_id not null references registry.places, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null,
  delivered_at timestamptz, closed_at timestamptz,
  -- From when its money may be paid out. Empty: not yet.
  free_at timestamptz,
  -- A return or dispute is open: its money waits.
  held boolean not null default false, held_why text, held_at timestamptz,
  unique (order_id, place)
);

-- Only ever added. A mistake is answered by another entry.
create table ledger.entries (
  id text primary key,
  -- What caused it. The same cause again books nothing.
  cause text not null unique,
  kind text not null check (kind in ('sale', 'share', 'fee', 'refund', 'taken_back', 'set_aside', 'paid_out', 'given_back', 'correction')),
  business platform.business_id not null, host platform.business_id not null, store platform.store_id not null references registry.stores,
  -- The seller's, when it moves a seller's money. Somebody who may only see that place reaches no other entry.
  place platform.place_id,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  test boolean not null,
  order_id text, part text, note text,
  happened_at timestamptz not null, booked_at timestamptz not null default now()
);
create index entries_by_part on ledger.entries (part);

-- main and cash: money that is there. The others: whom it belongs to. Below nothing, they owe it.
create table ledger.lines (
  id bigint generated always as identity primary key,
  entry text not null references ledger.entries,
  account text not null check (account in ('main', 'cash', 'place', 'store', 'platform', 'on_its_way')),
  -- For money that belongs to a seller, or is on its way to one.
  place platform.place_id check ((place is not null) = (account in ('place', 'on_its_way'))),
  -- Empty: the platform's. The store's business sees it all the same.
  business platform.business_id, host platform.business_id not null, store platform.store_id not null,
  currency text not null, test boolean not null,
  amount bigint not null check (amount <> 0)
);
create index lines_by_place on ledger.lines (place, currency) where place is not null;
create index lines_by_store on ledger.lines (store, account);
create index lines_by_entry on ledger.lines (entry);

-- All lines of an entry are written in one statement, and what is there equals what belongs to somebody.
create function ledger.even() returns trigger language plpgsql as $$ begin
  if exists (select from fresh group by entry having sum(case when account in ('main', 'cash') then amount else -amount end) <> 0)
    or exists (select from fresh f join ledger.entries e on e.id = f.entry where (e.currency, e.test, e.store, e.host) is distinct from (f.currency, f.test, f.store, f.host))
  then raise exception 'The lines of an entry do not add up'; end if;
  return null;
end $$;
create trigger even after insert on ledger.lines referencing new table as fresh for each statement execute function ledger.even();

create function ledger.never() returns trigger language plpgsql as $$ begin raise exception 'The ledger is only ever added to'; end $$;
create trigger never before update or delete or truncate on ledger.entries for each statement execute function ledger.never();
create trigger never before update or delete or truncate on ledger.lines for each statement execute function ledger.never();
create trigger never before update or delete or truncate on ledger.rules for each statement execute function ledger.never();

-- Money for a seller whose share wasn't divided off at payment. Set aside when proposed, so that nothing is paid twice.
create table ledger.payouts (
  id uuid primary key,
  place platform.place_id not null references registry.places, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null,
  currency text not null, test boolean not null, amount bigint not null check (amount > 0),
  state text not null default 'proposed' check (state in ('proposed', 'approved', 'paid', 'refused', 'failed')),
  proposed_by text not null, proposed_at timestamptz not null default now(),
  approved_by text, approved_at timestamptz, check (approved_by <> proposed_by),
  ended_by text, ended_at timestamptz,
  -- What the bank or Paystack calls it, or why it wasn't paid.
  reference text, why text,
  check (state not in ('approved', 'paid') or approved_by is not null)
);
create unique index one_payout_at_a_time on ledger.payouts (place, currency, test) where state in ('proposed', 'approved');

-- Money moved by a person's decision, such as after a dispute. Books nothing until a second person says yes.
create table ledger.corrections (
  id uuid primary key,
  place platform.place_id not null references registry.places, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null,
  currency text not null, test boolean not null,
  -- What the seller gains, or loses below nothing. The store gives or gets it.
  amount bigint not null check (amount <> 0),
  why text not null,
  state text not null default 'proposed' check (state in ('proposed', 'approved', 'refused')),
  proposed_by text not null, proposed_at timestamptz not null default now(),
  decided_by text, decided_at timestamptz, check (decided_by <> proposed_by or state = 'refused'),
  check (state <> 'approved' or decided_by is not null)
);

-- Each comparison with Paystack, one for a day.
create table ledger.looks (
  day date not null, test boolean not null,
  began_at timestamptz not null, ended_at timestamptz,
  -- How many of our payments were compared, how many differ, and payments at Paystack that aren't ours.
  compared integer, differ integer, others integer,
  primary key (day, test)
);

create table ledger.differences (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('missing_here', 'missing_there', 'amount', 'share', 'fee', 'refund')),
  reference text not null, test boolean not null,
  -- The receiving account it is about, for a share.
  account text not null default '',
  business platform.business_id, store platform.store_id, currency text,
  ours bigint, theirs bigint,
  first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
  -- When a later comparison found that both agree.
  gone_at timestamptz,
  explained_by text, explanation text,
  unique (kind, reference, account, test)
);

select platform.wall('ledger.rules'), platform.wall('ledger.payments'), platform.wall('ledger.parts'), platform.wall('ledger.entries'),
  platform.wall('ledger.lines'), platform.wall('ledger.payouts'), platform.wall('ledger.corrections');
-- Only for the platform's own staff.
alter table ledger.looks enable row level security;
create policy wall on ledger.looks using ((select platform.everywhere()));
alter table ledger.differences enable row level security;
create policy wall on ledger.differences using ((select platform.everywhere()));
revoke update, delete on ledger.rules, ledger.entries, ledger.lines from backend_ledger;
revoke delete on ledger.payments, ledger.parts, ledger.payouts, ledger.corrections from backend_ledger;
