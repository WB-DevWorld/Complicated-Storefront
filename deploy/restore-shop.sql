-- Puts ONE shop of the operator dashboard back to how it was in a copy, and leaves every other shop alone.
-- The copy must first stand beside the real database, under the name "earlier". The steps, and what comes
-- back and what doesn't, are in docs/runbooks/HOSTING.md. Run it on the database "dashboard":
--
--   psql -v ON_ERROR_STOP=1 -v shop=<its short name> -d dashboard -f restore-shop.sql
--
-- Everything happens in one step: an error anywhere changes nothing. It names no field, so new fields need no
-- change here. It follows the database's own links instead: the shop, its pages, articles, topics, menus and
-- pictures, its rules for customers of other shops, its ready-made answers, its referral partners,
-- their histories, and the rows inside each. What customers wrote stays as it is today: an old copy must not take a question away.
-- Referral partners that the back end keeps (BACKEND_PARTS) stand in its own database, and this doesn't reach them. A copy from
-- before that switch brings the dashboard's old ones back, and with those it stops asking the back end at its next start.
\set QUIET on
begin;
select set_config('restore.shop', :'shop', true) \g /dev/null
create extension if not exists postgres_fdw;
drop server if exists earlier cascade;
create server earlier foreign data wrapper postgres_fdw options (dbname 'earlier', host '/var/run/postgresql');
create user mapping for current_user server earlier options (user 'dashboard', password_required 'false');
create schema earlier;
import foreign schema public from server earlier into earlier;

do $$
declare
  key text := current_setting('restore.shop'); shop int; other text; n bigint; pass int; t record; f record; cols text; sets text; fixed text;
begin
  execute 'select id from earlier.shops where key = $1' into shop using key;
  if shop is null then raise exception 'the copy has no shop "%"', key; end if;
  execute 'select key from public.shops where id = $1' into other using shop;
  if other is distinct from key and exists (select from public.shops s where s.key = current_setting('restore.shop')) then raise exception 'the shop "%" was made again since the copy, so this can''t tell whose rows are whose', key; end if;
  if other is not null and other <> key then raise exception 'the shop in the copy is called "%" now', other; end if;

  -- What belongs to the shop, as "table, number of the row". Parents first.
  create temp table mine (tab text, id text, step int, primary key (tab, id)) on commit drop;
  insert into mine values ('shops', shop::text, 0);
  for t in select * from (values ('pages', 'shop_id'), ('articles', 'shop_id'), ('topics', 'shop_id'), ('menus', 'shop_id'), ('shop_access', 'shop_id'), ('ready_answers', 'shop_id'), ('referrers', 'shop_id'), ('pictures', 'shop_id')) x(tab, col) loop
    if to_regclass('earlier.' || t.tab) is not null then
      execute format('insert into mine select %L, id::text, 0 from earlier.%I where %I = $1', t.tab, t.tab, t.col) using shop;
      -- A row of the copy that belongs to another shop today is never taken over.
      execute format('select count(*) from public.%I p join mine m on m.tab = %L and m.id = p.id::text where p.%I is distinct from $1', t.tab, t.tab, t.col) into n using shop;
      if n > 0 then raise notice '% of its % stand without this shop today; they come back to it', n, t.tab;
        execute format('select count(*) from public.%I p join mine m on m.tab = %L and m.id = p.id::text where p.%I is not null and p.%I <> $1', t.tab, t.tab, t.col, t.col) into n using shop;
        if n > 0 then raise exception '% of its % belong to another shop today', n, t.tab; end if;
      end if;
    end if;
  end loop;
  -- Their histories: _pages_v and so on.
  for t in select x.tab from unnest(array['shops', 'pages', 'articles', 'menus']) x(tab) where to_regclass('earlier._' || x.tab || '_v') is not null loop
    execute format('insert into mine select %L, v.id::text, 1 from earlier.%I v join mine m on m.tab = %L and m.id = v.parent_id::text', '_' || t.tab || '_v', '_' || t.tab || '_v', t.tab);
  end loop;
  -- The tables inside a document start with its name and go when it goes. Those of other parts of the dashboard, such as staff and locks, don't.
  create temp table inside on commit drop as
    select distinct c.conrelid::regclass::text as child, c.confrelid::regclass::text as parent, a.attname::text as col
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confdeltype = 'c' and c.connamespace = 'public'::regnamespace and starts_with(c.conrelid::regclass::text, c.confrelid::regclass::text || '_') and to_regclass('earlier.' || c.conrelid::regclass::text) is not null;
  pass := 1;
  loop
    pass := pass + 1; n := 0;
    for t in select * from inside where parent in (select tab from mine where step = pass - 1 or (pass = 2 and step = 0)) loop
      execute format('insert into mine select %L, c.id::text, %s from earlier.%I c join mine m on m.tab = %L and m.id = c.%I::text on conflict do nothing', t.child, pass, t.child, t.parent, t.col);
      n := n + 1;
    end loop;
    exit when n = 0 or pass > 20;
  end loop;

  -- Today's histories and inner rows make room. The documents themselves are changed, not deleted, or staff would lose their right to the shop.
  for t in select x.tab from unnest(array['shops', 'pages', 'articles', 'menus']) x(tab) where to_regclass('public._' || x.tab || '_v') is not null loop
    execute format('delete from public.%I v using mine m where (m.tab = %L and m.id = v.parent_id::text) or (m.tab = %L and m.id = v.id::text)', '_' || t.tab || '_v', t.tab, '_' || t.tab || '_v');
  end loop;
  for t in select i.* from inside i where i.parent in ('shops', 'pages', 'articles', 'topics', 'menus', 'shop_access', 'ready_answers', 'pictures') loop
    execute format('delete from public.%I c using mine m where m.tab = %L and m.id = c.%I::text', t.child, t.parent, t.col);
  end loop;

  -- A shop has one set of these rules at most. One that was made again since the copy goes.
  if exists (select from mine where tab = 'shop_access') then
    execute 'delete from public.shop_access where shop_id = $1 and id::text not in (select id from mine where tab = ''shop_access'')' using shop;
  end if;

  -- The pictures' bytes stand under their fingerprint, shared by whoever uploaded the same file.
  if to_regclass('earlier.picture_files') is not null then
    select string_agg(quote_ident(a.attname), ', ') into cols from pg_attribute a join pg_attribute b on b.attrelid = 'public.picture_files'::regclass and b.attname = a.attname where a.attrelid = 'earlier.picture_files'::regclass and a.attnum > 0 and b.attnum > 0 and a.attname <> 'id';
    execute format('insert into public.picture_files (%s) select %s from earlier.picture_files where hash in (select p.hash from earlier.pictures p join mine m on m.tab = ''pictures'' and m.id = p.id::text) and hash not in (select hash from public.picture_files)', cols, cols);
  end if;

  -- Pictures before what shows them, then parents before what is inside them.
  for t in select tab, min(step) as step, count(*) as rows from mine group by tab order by tab <> 'pictures', min(step), tab <> 'topics', tab loop
    select string_agg(quote_ident(a.attname), ', ' order by a.attnum), string_agg(format('%1$I = excluded.%1$I', a.attname), ', ' order by a.attnum) filter (where a.attname <> 'id')
      into cols, sets from pg_attribute a join pg_attribute b on b.attrelid = format('public.%I', t.tab)::regclass and b.attname = a.attname and b.attnum > 0 and not b.attisdropped
      where a.attrelid = format('earlier.%I', t.tab)::regclass and a.attnum > 0 and not a.attisdropped;
    fixed := cols;
    -- A link to something that is gone since, such as a colleague, is left empty instead of stopping everything.
    for f in select a.attname, c.confrelid::regclass::text as target from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
             where c.contype = 'f' and c.confdeltype = 'n' and c.conrelid = format('public.%I', t.tab)::regclass loop
      fixed := regexp_replace(fixed, '(^|, )"?' || f.attname || '"?(,|$)', format('\1(select g.id from public.%I g where g.id = e.%I)\2', f.target, f.attname));
    end loop;
    execute format('insert into public.%I (%s) select %s from earlier.%I e where e.id::text in (select id from mine where tab = %L)%s', t.tab, cols, fixed, t.tab, t.tab,
      -- Room was made for the rest. If such a number is taken all the same, it is somebody else's row, and the error stops everything.
      case when t.step = 0 then ' on conflict (id) do update set ' || sets else '' end);
    get diagnostics n = row_count;
    if n <> t.rows then raise exception '% rows of % came back, not %', n, t.tab, t.rows; end if;
    if t.step = 0 then raise notice '%: % back', t.tab, n; end if;
  end loop;
  for t in select x.tab from unnest(array['pages', 'articles', 'topics', 'menus', 'ready_answers', 'referrers']) x(tab) where to_regclass('public.' || x.tab) is not null loop
    execute format('select count(*) from public.%I p where p.shop_id = $1 and p.id::text not in (select id from mine where tab = %L)', t.tab, t.tab) into n using shop;
    if n > 0 then raise notice '% of its % are newer than the copy and were left as they are', n, t.tab; end if;
  end loop;
end $$;
drop server earlier cascade;
drop schema earlier cascade;
commit;
\echo The shop is back. Look at it in the dashboard, then remove the copy: drop database earlier;
