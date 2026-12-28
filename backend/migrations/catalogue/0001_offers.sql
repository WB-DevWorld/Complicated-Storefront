-- What outside businesses sell (docs/architecture/OFFERS.md). Our own companies' products come through the PIM and are never here.
-- No table has a column for a fact such as colour or power: which facts an editor asks waits for the trial with twenty real
-- products. Here is only what can't be added later: ids that last, and where each value came from.
-- Ids are made by the core (docs/architecture/STORES-AND-SELLERS.md): prd_, ver_, off_ and a UUID. `business`: whose row it is.
-- `host`: the business that owns the store.

-- A thing, whoever sells it. The id means nothing and is never used again.
create table catalogue.products (
  id text primary key check (id ~ '^prd_[0-9a-f-]{36}$'),
  -- Whose page it is. Nobody else changes it.
  business text not null,
  created_at timestamptz(3) not null default now()
);
create index on catalogue.products (business);
-- One exact form of it: red, size M. A simple product has one.
create table catalogue.versions (
  id text primary key check (id ~ '^ver_[0-9a-f-]{36}$'),
  business text not null,
  product text not null references catalogue.products,
  -- In the order they were made.
  place integer not null,
  created_at timestamptz(3) not null default now(),
  unique (product, place), unique (id, product)
);

-- Where values came from: one row for each time somebody or something said some.
create table catalogue.sources (
  id bigint generated always as identity primary key,
  business text not null,
  -- typed: by a person in the editor. file: from a list they sent. Others are added when there is a way in that uses them.
  way text not null check (way in ('typed', 'file')),
  person text, who text,
  at timestamptz(3) not null default now()
);
-- Every value ever said. The newest of a product, version, code and language counts. "Nobody looked" is that there is none.
create table catalogue.said (
  id bigint generated always as identity primary key,
  business text not null,
  product text not null references catalogue.products,
  -- Empty: of the whole product.
  version text,
  code text not null,
  -- Empty for what is the same in every language.
  language text,
  -- none: looked, there is none. not_applicable: makes no sense here. not_said: looked, and the source doesn't say.
  -- taken_back: as if nobody had looked.
  state text not null check (state in ('value', 'none', 'not_applicable', 'not_said', 'taken_back')),
  value jsonb,
  source bigint not null references catalogue.sources,
  foreign key (version, product) references catalogue.versions (id, product),
  check ((state = 'value') = (value is not null))
);
create index on catalogue.said (product, code, id desc);
create index on catalogue.said (source);

-- One seller's promise to sell one product in one store.
create table catalogue.offers (
  id text primary key check (id ~ '^off_[0-9a-f-]{36}$'),
  product text not null references catalogue.products,
  place text not null, business text not null, store text not null, host text not null,
  -- Its address in the store. Chosen once, because links and search engines keep it.
  handle text not null,
  -- What it is written in, and what its prices are in.
  language text not null check (language ~ '^[a-z]{2}$'),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  -- draft: nobody but the seller and the store has seen it. ended: for good.
  state text not null default 'draft' check (state in ('draft', 'live', 'paused', 'ended')),
  -- The seller asks the store to look at it: a new offer, or changed words and pictures of one that is live.
  asked_at timestamptz(3),
  -- Used goods would look new until every shop shows their condition and faults (docs/decisions/every-kind-of-product.md).
  condition text not null default 'new' check (condition = 'new'),
  -- Shoppers see what was said up to this one. What the seller changed since waits for a person.
  released bigint,
  -- Why the store sent it back, for the seller.
  answer text,
  -- Goes up with each change, so that two people never overwrite each other.
  revision integer not null default 1,
  created_at timestamptz(3) not null default now(),
  updated_at timestamptz(3) not null default now(),
  unique (place, product), unique (store, handle)
);
create index on catalogue.offers (product);
create index on catalogue.offers (store, asked_at) where asked_at is not null;
create table catalogue.offer_versions (
  offer text not null references catalogue.offers,
  version text not null references catalogue.versions,
  -- The same as the offer's, so that a seller's own code is there once.
  place text not null, business text not null, host text not null,
  code text,
  -- Whole minor units of the offer's currency.
  price bigint check (price > 0),
  -- The last count we know. Medusa counts what is sold.
  stock integer check (stock >= 0),
  -- A person of the store has let it be shown.
  released boolean not null default false,
  -- The seller took it off sale. It stays, because orders name it.
  off boolean not null default false,
  primary key (offer, version)
);
create unique index on catalogue.offer_versions (place, lower(code)) where code is not null and not off;
-- Each price and each count that a seller gave, for as long as the offer is known.
create table catalogue.figures (
  id bigint generated always as identity primary key,
  business text not null,
  offer text not null, version text not null,
  what text not null check (what in ('price', 'stock')),
  currency text, amount bigint,
  source bigint not null references catalogue.sources,
  foreign key (offer, version) references catalogue.offer_versions
);
create index on catalogue.figures (offer, version, id);
-- What was said is never changed or taken away, also not by a fault in our own code.
revoke update, delete on catalogue.said, catalogue.figures from backend_catalogue;

-- Nobody sees or changes a row of another business. The store's owner sees an offer once its seller has asked for a look (`answer`: it was sent back), and with
-- it what was said of that product. Without app.business or app.scope, set for one transaction, there is nothing at all.
create function catalogue.asks(owner text) returns boolean language sql stable
  return coalesce(owner = nullif(current_setting('app.business', true), '') or current_setting('app.scope', true) = 'platform', false);
do $$ declare t text; begin
  foreach t in array array['products', 'versions', 'sources', 'said', 'offers', 'offer_versions', 'figures'] loop
    execute format('alter table catalogue.%I enable row level security', t);
    execute format('create policy own on catalogue.%I using (catalogue.asks(business)) with check (catalogue.asks(business))', t);
  end loop;
end $$;
create policy host_reads on catalogue.offers for select using (catalogue.asks(host) and (asked_at is not null or answer is not null or released is not null));
create policy host_decides on catalogue.offers for update using (catalogue.asks(host) and asked_at is not null) with check (catalogue.asks(host));
create policy host_reads on catalogue.offer_versions for select using (catalogue.asks(host) and exists (select from catalogue.offers o where o.id = offer));
create policy host_decides on catalogue.offer_versions for update using (catalogue.asks(host) and exists (select from catalogue.offers o where o.id = offer and o.asked_at is not null)) with check (catalogue.asks(host));
create policy host_reads on catalogue.versions for select using (exists (select from catalogue.offers o where o.product = versions.product));
create policy host_reads on catalogue.said for select using (exists (select from catalogue.offers o where o.product = said.product));

-- Who did what, written with the change itself. The dashboard keeps the history: it fetches each line and then says so.
create table catalogue.history (
  id bigint generated always as identity primary key,
  shop text not null,
  staff integer, who text,
  what text not null, words text not null,
  at timestamptz(3) not null default now()
);
