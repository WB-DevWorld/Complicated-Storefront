-- A wish that needs another thing in Medusa first, such as a way of delivery of a seller without goods. It waits here, and not as a job that fails.
create table engine.waiting (
  kind text not null,
  id text not null,
  business platform.business_id not null,
  version bigint not null,
  -- The whole wish, to be said again.
  wish jsonb not null,
  -- What it needs first, as kind and id. One of them being made is reason enough to look again.
  needs text[] not null,
  since timestamptz not null default now(),
  primary key (kind, id)
);
create index on engine.waiting using gin (needs);
select platform.wall('engine.waiting');
