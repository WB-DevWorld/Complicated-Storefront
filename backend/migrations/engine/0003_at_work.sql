-- Who works on which thing in Medusa now. While Medusa thinks no transaction is open, so no lock of the database can say it.
create table engine.at_work (
  kind text not null,
  id text not null,
  business platform.business_id not null,
  -- The wish it is done for. The same wish may go on where it was cut off.
  version bigint not null,
  -- A worker that died never says that it is done. After this moment another may take the thing.
  until timestamptz not null,
  primary key (kind, id)
);
select platform.wall('engine.at_work');
