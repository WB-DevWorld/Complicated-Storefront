-- The lasting ids, and the wall between businesses (docs/architecture/STORES-AND-SELLERS.md).
create domain platform.business_id as text check (value ~ '^biz_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$');
create domain platform.store_id as text check (value ~ '^sto_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$');
create domain platform.place_id as text check (value ~ '^plc_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$');

-- For whom this transaction works. It says so itself, and without that it reaches no row behind a wall.
create function platform.everywhere() returns boolean language sql stable parallel safe
  as $$ select coalesce(current_setting('app.scope', true) = 'platform', false) $$;
create function platform.the_business() returns text language sql stable parallel safe as $$ select nullif(current_setting('app.business', true), '') $$;
create function platform.the_store() returns text language sql stable parallel safe as $$ select nullif(current_setting('app.store', true), '') $$;
create function platform.the_place() returns text language sql stable parallel safe as $$ select nullif(current_setting('app.place', true), '') $$;

-- Puts the wall around a table, by the columns it has. `business`: whose row it is. `host`: the business that owns the
-- store, on rows that it may see too. `store` and `place`: for work that is narrowed to one of them.
create function platform.wall(walled regclass) returns void language plpgsql set search_path = pg_catalog, pg_temp as $$
declare
  has text[] := array(select attname::text from pg_attribute where attrelid = walled and attnum > 0 and not attisdropped
    and (attname, atttypid) in (('business', 'platform.business_id'::regtype), ('host', 'platform.business_id'::regtype), ('store', 'platform.store_id'::regtype), ('place', 'platform.place_id'::regtype)));
  rule text;
begin
  if not 'business' = any(has) then raise exception '% has no column "business" of the type platform.business_id', walled; end if;
  rule := '(select platform.the_business()) in (business::text' || case when 'host' = any(has) then ', host::text' else '' end || ')'
    || ' and ((select platform.the_store()) is null' || case when 'store' = any(has) then ' or store::text = (select platform.the_store())' else '' end || ')'
    || ' and ((select platform.the_place()) is null' || case when 'place' = any(has) then ' or place::text = (select platform.the_place())' else '' end || ')';
  execute format('alter table %s enable row level security', walled);
  execute format('create policy wall on %s using ((select platform.everywhere()) or (%s))', walled, rule);
end $$;
revoke all on function platform.wall(regclass) from public;
