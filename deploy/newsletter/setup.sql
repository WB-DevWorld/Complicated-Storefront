-- Settings of the list software (listmonk 6.2.0), written before it starts, at every deployment.
-- What is set here is not to be changed on its settings page: the next deployment puts it back.
\set ON_ERROR_STOP on
begin;
select not exists (select from roles where name = 'Shop') as first \gset

\if :first
-- The samples it comes with.
delete from campaigns; delete from subscribers; delete from lists; delete from templates where name like 'Sample%';
\endif

create temp table wanted (key text, value jsonb);
insert into wanted values
  ('app.site_name', to_jsonb('News'::text)), ('app.root_url', to_jsonb(:'url'::text)), ('app.from_email', to_jsonb(:'from'::text)),
  -- People sign up in a shop, never here, and old newsletters are not public.
  ('app.enable_public_subscription_page', 'false'), ('app.enable_public_archive', 'false'), ('app.send_optin_confirmation', 'false'),
  -- Never more in 24 hours than the mail service allows, and slowly.
  ('app.concurrency', '2'), ('app.message_rate', '2'), ('app.batch_size', '100'),
  ('app.message_sliding_window', 'true'), ('app.message_sliding_window_duration', '"24h"'), ('app.message_sliding_window_rate', to_jsonb(:'per_day'::int)),
  -- Nobody is watched while reading. Everybody can stop with one press.
  ('privacy.individual_tracking', 'false'), ('privacy.disable_tracking', 'true'), ('privacy.unsubscribe_header', 'true'), ('privacy.allow_blocklist', 'true'), ('privacy.allow_wipe', 'true'),
  ('smtp', jsonb_build_array(jsonb_build_object('enabled', true, 'name', 'email', 'host', :'smtp_host'::text, 'port', :'smtp_port'::int, 'auth_protocol', :'smtp_auth'::text, 'username', :'smtp_user'::text, 'password', :'smtp_password'::text,
    'hello_hostname', '', 'max_conns', 2, 'idle_timeout', '15s', 'wait_timeout', '5s', 'max_msg_retries', 2, 'msg_retry_delay', '1s', 'tls_type', :'smtp_tls'::text, 'tls_skip_verify', false, 'email_headers', '[]'::jsonb, 'from_addresses', '[]'::jsonb))),
  -- An address that doesn't exist, or whose owner calls the email spam, is never written to again.
  ('bounce.enabled', to_jsonb(:'bounce_key' <> '')), ('bounce.webhooks_enabled', to_jsonb(:'bounce_key' <> '')), ('bounce.forwardemail', jsonb_build_object('enabled', :'bounce_key' <> '', 'key', :'bounce_key'::text));
select count(*) = (select count(*) from settings join wanted using (key)) as known from wanted \gset
\if :known
\else
\warn 'This version of the list software has other settings than setup.sql expects.'
select 1/0;
\endif
update settings set value = wanted.value, updated_at = now() from wanted where settings.key = wanted.key;

-- The shop writes the email that asks people to confirm. This only carries it.
insert into templates (id, name, type, subject, body) values (1000, 'Email from a shop', 'tx', '{{ .Tx.Subject }}', '{{ .Tx.Data.html | Safe }}')
  on conflict (id) do update set body = excluded.body, subject = excluded.subject, type = excluded.type;

-- One private list for each shop, as "1000=Name,1001=Other name". A list that is left out here stays.
insert into lists (id, uuid, name, type, optin)
  select split_part(x, '=', 1)::int, gen_random_uuid(), trim(split_part(x, '=', 2)), 'private', 'single' from regexp_split_to_table(:'lists', ',') x where trim(x) <> ''
  on conflict (id) do update set name = excluded.name;

-- The shops' key: it can add people and send that one email. It can't read settings or send a newsletter.
insert into roles (type, name, permissions) values ('user', 'Shop', '{subscribers:get_all,subscribers:manage,lists:get_all,lists:manage_all,tx:send}')
  on conflict (type, name) where name is not null do update set permissions = excluded.permissions;
insert into users (username, name, email, type, status, password, user_role_id)
  select 'shop', 'Shop', 'shop@api', 'api', 'enabled', encode(sha256(convert_to(:'shop_key', 'UTF8')), 'hex'), id from roles where type = 'user' and name = 'Shop'
  on conflict (username) do update set password = excluded.password, user_role_id = excluded.user_role_id;
commit;
