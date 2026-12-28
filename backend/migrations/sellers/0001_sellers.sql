-- Sellers inside a store: how they join, on which terms, and who stops them (docs/architecture/SELLERS.md).
-- In every table `business` is the one that owns the store: joining is the store's own work, and an applicant has no
-- business here before the approval. Both columns come from the transaction, which says for whom it works.
-- Names, emails, phone numbers and tax numbers are personal or business data of the seller. No bank account is kept here.

-- What a store decided about sellers. A store without a line here takes none.
create table sellers.stores (
  store platform.store_id primary key default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  -- Whether anybody can be invited. The platform's word, like the next three.
  open boolean not null default false,
  -- Who checks a new seller: the store, or the platform alone. The platform can overrule the store in both.
  checked_by text not null default 'store' check (checked_by in ('store', 'platform')),
  judged_by text not null default 'store' check (judged_by in ('store', 'platform')),
  -- A trial with sellers we know: terms that no lawyer has checked are enough. Never for a store that is open to customers.
  trial boolean not null default false,
  -- What the store offers to a new seller: its share in hundredths of a percent, and the days that money waits after
  -- delivery. An applicant agrees to the figures of that day; what counts for a place stands in the registry.
  commission integer check (commission between 0 and 9000),
  payout_days integer not null default 7 check (payout_days between 0 and 90),
  -- The same while the seller is new.
  new_payout_days integer not null default 14 check (new_payout_days between 0 and 90),
  -- What a new seller may do at most, and for how many days somebody is new.
  new_days integer not null default 90 check (new_days between 0 and 730),
  new_offers integer not null default 50 check (new_offers between 1 and 100000),
  new_orders integer not null default 20 check (new_orders between 1 and 100000),
  updated_at timestamptz(3) not null default now()
);

-- Every version that was ever public. None is changed or deleted, because sellers agreed to these very words.
create table sellers.terms (
  id integer generated always as identity primary key,
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  version integer not null,
  words text not null,
  -- Staff say that a lawyer has checked these words. Until then they are shown as a draft.
  lawyer boolean not null,
  -- Sellers who are here already may go on until then without having agreed.
  due_at timestamptz(3) not null,
  published_at timestamptz(3) not null default now(),
  unique (store, version)
);

-- An application to sell in a store, and after its approval the reasons why the seller may or may not sell. The place
-- itself, its status, its commission and people's rights in it belong to the registry.
create table sellers.applications (
  id text primary key check (id like 'app\_%'),
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  -- What staff and the history call it, so that no line of the history holds a name.
  number integer not null,
  status text not null default 'filling' check (status in ('filling', 'waiting', 'refused', 'withdrawn', 'approved')),
  -- The registry's numbers, from the approval on: the business that sells, and its place in this store.
  seller platform.business_id, place platform.place_id,
  foreign key (place, seller, business, store) references registry.places (id, business, host, store) on update cascade,
  -- Why somebody approved doesn't sell. The place's status follows from these four.
  paused boolean not null default false,
  stopped_by text check (stopped_by in ('store', 'platform')),
  lapsed boolean not null default false,
  closed boolean not null default false,
  -- Who refused or closed it. What the platform did, the store can't undo.
  ended_by text check (ended_by in ('seller', 'store', 'platform')),
  -- Said to the seller: why it was sent back, refused, suspended or closed.
  reason text,
  -- By hand: 'lifted' is never new, 'kept' is new until somebody says otherwise.
  limits text check (limits in ('lifted', 'kept')),
  -- The store's figures as they were when the seller sent the application.
  commission integer, payout_days integer, new_payout_days integer, new_days integer,
  -- What the seller says about the business.
  name text, company text, registration text, tax text, country text, address text,
  contact text, email text, phone text, goods text,
  sent_at timestamptz(3), approved_at timestamptz(3),
  created_at timestamptz(3) not null default now(),
  updated_at timestamptz(3) not null default now(),
  unique (store, number),
  check ((status = 'approved') = (place is not null and approved_at is not null))
);

-- One live application for each place. A closed one stays for the record when the business comes back.
create unique index on sellers.applications (place) where not closed;

-- Who works for a seller. The number is AccessLobby's.
create table sellers.people (
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  application text not null references sellers.applications on delete cascade,
  person text not null,
  name text not null,
  role text not null check (role in ('owner', 'helper')),
  since timestamptz(3) not null default now(),
  primary key (application, person)
);
create index on sellers.people (person);

-- The database keeps only the fingerprint of a link. Without an application it invites a new seller, with one a helper of that seller.
create table sellers.invitations (
  id integer generated always as identity primary key,
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  application text references sellers.applications on delete cascade,
  print text not null unique,
  -- For whoever wrote it, to tell the open ones apart.
  note text,
  by_name text not null,
  expires_at timestamptz(3) not null,
  used_at timestamptz(3), withdrawn_at timestamptz(3),
  created_at timestamptz(3) not null default now()
);
create index on sellers.invitations (store);

create table sellers.agreed (
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  application text not null references sellers.applications on delete cascade,
  terms integer not null references sellers.terms,
  person text not null, name text not null,
  at timestamptz(3) not null default now(),
  primary key (application, terms)
);

-- What happened to an application and its place, for the seller and the store to read. `side`: the seller sees that, and not which person of the staff.
create table sellers.steps (
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  id bigint generated always as identity primary key,
  application text not null references sellers.applications on delete cascade,
  side text not null check (side in ('seller', 'store', 'platform', 'system')),
  who text,
  what text not null,
  reason text,
  at timestamptz(3) not null default now()
);
create index on sellers.steps (application, id);

-- What staff did. The dashboard keeps the history: it fetches each line and then says so.
create table sellers.history (
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  id bigint generated always as identity primary key,
  shop text not null,
  staff integer, who text,
  what text not null, words text not null,
  at timestamptz(3) not null default now()
);

select platform.wall('sellers.stores'), platform.wall('sellers.terms'), platform.wall('sellers.applications'), platform.wall('sellers.people'),
  platform.wall('sellers.invitations'), platform.wall('sellers.agreed'), platform.wall('sellers.steps'), platform.wall('sellers.history');
-- What sellers agreed to, and what happened, stays as it was.
revoke update, delete on sellers.terms, sellers.agreed, sellers.steps from backend_sellers;
