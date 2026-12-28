-- What shoppers can find over all stores (docs/architecture/SEARCH-ALL-STORES.md). A copy of what each store's own pages show to
-- everybody, so all of it can be thrown away and read again. No customer, cost or stock count is in it.
create extension if not exists pg_trgm;

create table search.stores (
  -- The store's short name.
  store text primary key,
  -- When its goods were last read from the first to the last one.
  read_at timestamptz,
  -- The reading that goes on now, and since when. One server at a time reads a store.
  turn uuid,
  turn_at timestamptz
);

-- In which country a store sells in which currency.
create table search.sold_in (
  store text not null references search.stores on delete cascade,
  country text not null check (country ~ '^[a-z]{2}$'),
  currency text not null check (currency ~ '^[a-z]{3}$'),
  primary key (country, store)
);

create table search.goods (
  id bigint generated always as identity primary key,
  store text not null references search.stores on delete cascade,
  currency text not null,
  -- Medusa's number of the product. Two stores that list the same number sell the same thing.
  item text not null,
  -- What it is the same as: the number above, until offers of several sellers are matched.
  product text not null,
  -- Its address in the store.
  handle text not null,
  title text not null,
  brand text,
  picture text,
  -- The company that sells it: its name, and the short form of it for an address.
  seller text,
  seller_name text,
  condition text not null default 'new' check (condition in ('new', 'used', 'renewed')),
  -- In minor units. None means that people ask for the price.
  price bigint check (price > 0),
  was bigint check (was > price),
  -- Other sizes or kinds cost more.
  price_from boolean not null default false,
  in_stock boolean not null,
  words tsvector not null,
  -- Of everything above: a row that didn't change isn't written again.
  print text not null,
  unique (store, currency, item)
);
create index goods_words on search.goods using gin (words);
create index goods_product on search.goods (product);
create index goods_seller on search.goods (store, seller);

-- What a reading has met so far. What it didn't meet by its end is gone from the store.
create table search.met (turn uuid not null, currency text not null, item text not null, primary key (turn, currency, item));

-- Every word that goods have or had, to understand a slip of the finger. One that nobody uses any more does no harm.
create table search.words (word text primary key);
create index words_alike on search.words using gin (word gin_trgm_ops);
