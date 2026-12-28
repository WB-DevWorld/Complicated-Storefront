-- Pictures that a customer or a seller shows in a dispute. The dashboard has drawn each again, so nothing of the phone or the place is
-- left in it. They go 90 days after the end, or earlier when whoever they are of asks (src/sellers/pictures.service.ts).
create table sellers.dispute_pictures (
  id text primary key check (id like 'pic\_%'),
  store platform.store_id not null default platform.the_store(),
  business platform.business_id not null default platform.the_business(),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  dispute text not null references sellers.disputes on delete cascade,
  side text not null check (side in ('customer', 'seller')),
  bytes bytea not null check (octet_length(bytes) <= 3000000),
  at timestamptz(3) not null default now()
);
create index on sellers.dispute_pictures (dispute, at);
select platform.wall('sellers.dispute_pictures');
revoke update on sellers.dispute_pictures from backend_sellers;
