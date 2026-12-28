-- Emails to sellers about their orders, returns and payouts (src/sellers/notices.ts). Automatic like those a shop hands
-- over, but still of use after a day, so each says for how many hours. Empty: as many as src/messages/sending.ts says.
alter table messages.mails add column hours integer check (hours between 1 and 168);

create function messages.add_notice(key text, shop text, address text, subject text, words text, hours integer) returns void
  language sql security definer set search_path = messages, pg_temp
  as $$ insert into messages.mails (key, shop, address, subject, words, automatic, hours) values ($1, $2, $3, $4, $5, true, $6) on conflict (key) do nothing $$;
revoke all on function messages.add_notice(text, text, text, text, text, integer) from public;
grant execute on function messages.add_notice(text, text, text, text, text, integer) to backend_sellers;
