-- Whose goods these are, in a store where several businesses sell. The registry knows the place's name, and whether it may
-- sell now. Empty: the store's own company, or one that the registry doesn't know.
alter table search.goods drop column seller;
alter table search.goods add column place platform.place_id references registry.places;
create index goods_of_place on search.goods (place) where place is not null;
