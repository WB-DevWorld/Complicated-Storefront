-- Whose each entry is, from its sales channel (migrations/registry/0002_shops.sql). Empty while nobody has said whose the channel is.
select registry.mark('marketing.spending', 'channel');
create index spending_of_nobody on marketing.spending (channel) where store is null;
