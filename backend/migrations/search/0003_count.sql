-- Postgres plans by what it last counted. Right after many goods came in it knows nothing of them, and the commonest search
-- takes seconds instead of a fraction. By itself it counts about a minute later. Only the owner of a table may ask for it.
create function search.count_anew() returns void language plpgsql security definer set search_path = search, pg_temp as $$
begin
  -- Another server is at it, or little has changed since. So a first filling is counted a few times, and not after each store.
  if not pg_try_advisory_xact_lock(hashtextextended('search count', 0)) then return; end if;
  if exists (select 1 from pg_stat_user_tables where relid = 'search.goods'::regclass and n_mod_since_analyze > greatest(1000, (select reltuples from pg_class where oid = 'search.goods'::regclass) / 2)) then
    analyze search.goods, search.sold_in, search.words;
  end if;
end $$;
revoke all on function search.count_anew() from public;
grant execute on function search.count_anew() to backend_search;
