-- Which of our ids is which of Medusa's (docs/architecture/STORES-AND-SELLERS.md).
create table engine.links (
  -- "channel", "key", "stock-place" and so on: src/engine/kinds/.
  kind text not null,
  -- Our id: a store's, a place's, an offer's.
  id text not null,
  business text not null,
  -- Medusa's number. Null while Medusa has refused it and nothing was made.
  medusa text,
  -- When it was wanted so, in microseconds. An older wish that comes late changes nothing.
  version bigint not null,
  -- Why Medusa won't have the newest wish. Null when it stands there as wanted.
  refused text,
  changed_at timestamptz(3) not null default now(),
  primary key (kind, id),
  unique (kind, medusa)
);
