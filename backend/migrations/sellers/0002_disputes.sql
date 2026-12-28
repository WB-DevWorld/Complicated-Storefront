-- Quarrels about one seller's part of an order, and what buyers say about a seller (docs/architecture/DISPUTES-AND-RATINGS.md).
-- No row names a customer: whoever asks is compared with the order in Medusa. `part` and `order_id` are ids of
-- others, so they are plain text here. As in 0001, `business` is the one that owns the store.
alter table sellers.stores
  -- How long after delivery a customer may open one, how long the seller has to answer, and how long both may ask the platform again.
  add dispute_days integer not null default 14 check (dispute_days between 1 and 180),
  add answer_days integer not null default 3 check (answer_days between 1 and 30),
  add appeal_days integer not null default 3 check (appeal_days between 1 and 30);

create table sellers.disputes (
  id text primary key check (id like 'dsp\_%'),
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  number integer not null,
  part text not null, order_id text not null, order_number integer, currency text not null,
  place platform.place_id not null, seller platform.business_id not null,
  foreign key (place, seller, business, store) references registry.places (id, business, host, store) on update cascade,
  about text not null check (about in ('late', 'different', 'damaged', 'other')),
  state text not null default 'answering' check (state in ('answering', 'judging', 'decided', 'appealed', 'over')),
  outcome text check (outcome in ('withdrawn', 'agreed', 'judged')),
  -- Whole minor units: what the customer wants back, what the seller offers, and what was decided.
  asked bigint not null check (asked > 0),
  offered bigint check (offered > 0 and offered <= asked),
  amount bigint check (amount >= 0 and amount <= asked),
  decided_by text check (decided_by in ('store', 'platform')),
  reason text,
  -- Until when the seller may answer, and when a decision is carried out unless somebody asks the platform again.
  -- Empty until everybody whose days these are was told (src/sellers/letters.ts).
  answer_by timestamptz(3), due_at timestamptz(3),
  -- Where in the shop the customer was, for the link and the language of their letters.
  country text not null default 'gh', lang text not null default 'en' check (lang in ('en', 'fr')),
  customer_content boolean not null default false, seller_content boolean not null default false,
  -- What was really asked to go back, which is less than decided when less was left.
  paid_back bigint,
  opened_at timestamptz(3) not null default now(), ended_at timestamptz(3),
  unique (store, number),
  check ((state = 'over') = (outcome is not null and ended_at is not null)),
  check (state <> 'decided' or (amount is not null and decided_by is not null))
);
create unique index on sellers.disputes (part) where state <> 'over';
create index on sellers.disputes (place, opened_at desc);
create index on sellers.disputes (part);

-- Everything that was said and done, in its order.
create table sellers.dispute_steps (
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  id bigint generated always as identity primary key,
  dispute text not null references sellers.disputes on delete cascade,
  side text not null check (side in ('customer', 'seller', 'store', 'platform', 'system')),
  -- Staff and sellers by name. A customer never.
  who text,
  what text not null, words text, amount bigint,
  at timestamptz(3) not null default now()
);
create index on sellers.dispute_steps (dispute, id);

-- One row for each email about a dispute. The address and the words are only in `messages`.
create table sellers.dispute_letters (
  key text primary key,
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  dispute text not null references sellers.disputes on delete cascade,
  side text not null check (side in ('customer', 'seller')),
  what text not null, amount bigint,
  -- Somebody's days begin only when this was sent.
  starts boolean not null,
  made_at timestamptz(3) not null default now(), handed_at timestamptz(3), told_at timestamptz(3), problem text
);
create index on sellers.dispute_letters (dispute, made_at);
create index on sellers.dispute_letters (made_at) where told_at is null and problem is null;

create table sellers.ratings (
  id text primary key check (id like 'rat\_%'),
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  part text not null unique,
  place platform.place_id not null, seller platform.business_id not null,
  foreign key (place, seller, business, store) references registry.places (id, business, host, store) on update cascade,
  -- The stars of a real buyer always count. Staff decide only whether words are shown.
  stars integer not null check (stars between 1 and 5),
  words text, words_state text check (words_state in ('waiting', 'shown', 'refused')), words_reason text,
  reply text, reply_state text check (reply_state in ('waiting', 'shown', 'refused')), reply_reason text,
  at timestamptz(3) not null default now(), changed_at timestamptz(3) not null default now(),
  check ((words is null) = (words_state is null)), check ((reply is null) = (reply_state is null)), check (reply is null or words is not null)
);
create index on sellers.ratings (place, at desc);

select platform.wall('sellers.disputes'), platform.wall('sellers.dispute_steps'), platform.wall('sellers.dispute_letters'), platform.wall('sellers.ratings');
revoke update, delete on sellers.dispute_steps from backend_sellers;
revoke delete on sellers.disputes from backend_sellers;
