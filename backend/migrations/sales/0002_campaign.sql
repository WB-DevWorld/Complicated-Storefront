-- The campaign that brought an order, as the shop wrote it on the order. No row has one without a source.
alter table sales.orders
  add column campaign_source text,
  add column campaign_medium text,
  add column campaign_name text,
  add column campaign_at timestamptz,
  add check (campaign_source is not null or (campaign_medium is null and campaign_name is null and campaign_at is null));
