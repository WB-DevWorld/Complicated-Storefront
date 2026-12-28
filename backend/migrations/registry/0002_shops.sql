-- How the areas from before the registry know whose their rows are. They name a shop by its short name, or a sales
-- channel in Medusa. The registry finds the store and the business, in the database itself, so that no way of writing
-- a row can leave them out or name the wrong ones.

-- The store with this short name. Only the dashboard's server names shops, and it knows them, so a new one gets a
-- store at once: with the platform's own business, until somebody says whose it is.
create function registry.store_of(shop text, out business text, out store text) language plpgsql security definer set search_path = registry, pg_temp as $$
declare place text;
begin
  select s.business, s.id into business, store from registry.stores s where s.key = shop;
  if found then return; end if;
  -- One at a time: two servers may name the same new shop in the same moment.
  perform pg_advisory_xact_lock(hashtextextended('registry status', 0));
  select s.business, s.id into business, store from registry.stores s where s.key = shop;
  if found then return; end if;
  select n.business into business from registry.names n where n.system = 'platform' and n.kind = 'house' and n.theirs = 'house';
  if not found then
    business := 'biz_' || gen_random_uuid();
    insert into registry.businesses (id, name, country) values (business, 'The platform', 'ZZ');
    insert into registry.names (system, kind, theirs, business) values ('platform', 'house', 'house', business);
  end if;
  store := 'sto_' || gen_random_uuid(); place := 'plc_' || gen_random_uuid();
  insert into registry.stores (id, business, key, name) values (store, business, shop, shop);
  insert into registry.places (id, store, business, host, name, handle) values (place, store, business, business, shop, coalesce(nullif(trim(both '-' from regexp_replace(shop, '-+', '-', 'g')), ''), 'shop'));
  insert into registry.history (business, store, who, what) values (business, store, 'platform', 'Made the store when the dashboard first named it');
end $$;

-- The store that sells through this channel of Medusa. The short name on an order can be written by the customer's own
-- browser, so it only chooses among the stores of the business that the channel belongs to.
create function registry.store_in(channel text, shop text, out business text, out store text) language plpgsql stable security definer set search_path = registry, pg_temp as $$
begin
  select n.business, n.store into business, store from registry.names n where n.system = 'medusa' and n.kind = 'sales_channel' and n.theirs = channel;
  if found and shop is not null then store := coalesce((select s.id::text from registry.stores s where s.key = shop and s.business::text = store_in.business), store); end if;
end $$;

create function registry.fill() returns trigger language plpgsql security definer set search_path = registry, pg_temp as $$
begin
  if tg_argv[0] = 'shop' then select s.business, s.store into new.business, new.store from registry.store_of(new.shop) s;
  else select s.business, s.store into new.business, new.store from registry.store_in(new.channel, to_jsonb(new) ->> 'shop') s; end if;
  return new;
end $$;

-- Puts business, store and the wall on a table that names a shop ('shop') or a sales channel ('channel'). A channel may
-- not be known yet: then both are empty, and only the platform's own work reaches the row.
create function registry.mark(marked regclass, by_its text) returns void language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if by_its not in ('shop', 'channel') then raise exception 'By its shop or its channel, not %', by_its; end if;
  execute format('alter table %s add column business platform.business_id, add column store platform.store_id', marked);
  execute format('create trigger whose before insert or update on %s for each row execute function registry.fill(%L)', marked, by_its);
  -- What is there already goes through the same door.
  execute format('update %s set %I = %I', marked, by_its, by_its);
  if by_its = 'shop' then execute format('alter table %s alter column business set not null, alter column store set not null', marked); end if;
  execute format('alter table %s add foreign key (store, business) references registry.stores (id, business) on update cascade', marked);
  perform platform.wall(marked);
end $$;

revoke all on all functions in schema registry from public;
grant execute on function registry.store_of(text), registry.store_in(text, text) to backend_registry;
