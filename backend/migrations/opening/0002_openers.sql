-- Who may open a store for a business (docs/architecture/OPENING-A-STORE.md). There is no right for it in the registry, because
-- the store isn't there yet. The dashboard names them all together with the brand, so a name that is gone there is gone here.
create table opening.openers (
  business platform.business_id not null references registry.businesses,
  person uuid not null,
  since timestamptz(3) not null default now(),
  primary key (business, person)
);
select platform.wall('opening.openers');
