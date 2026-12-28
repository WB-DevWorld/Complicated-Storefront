-- A customer who asks for it gets their own words out of a dispute that is over. Everything else of a dispute's steps
-- still can't be changed by anybody, and only the platform's own work may do this: what was asked, offered and decided stays for the books.
create function sellers.forget_words(which text) returns integer
  language sql security definer set search_path = sellers, pg_temp
  as $$
    with gone as (update sellers.dispute_steps s set words = null from sellers.disputes d where d.id = $1 and s.dispute = d.id and d.state = 'over' and s.side = 'customer' and s.words is not null and (select platform.everywhere()) returning 1)
    select count(*)::int from gone
  $$;
revoke all on function sellers.forget_words(text) from public;
grant execute on function sellers.forget_words(text) to backend_sellers;
