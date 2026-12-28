-- A link belongs to a business, so another one's work can't reach it.
alter table engine.links alter column business type platform.business_id;
select platform.wall('engine.links');
