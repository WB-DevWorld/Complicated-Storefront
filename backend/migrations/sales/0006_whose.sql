-- Whose each order is, from its sales channel (migrations/registry/0002_shops.sql). Empty while nobody has said whose the channel is.
select registry.mark('sales.orders', 'channel');
create index orders_of_store on sales.orders (store, placed_at);
create index orders_of_nobody on sales.orders (channel) where store is null;
