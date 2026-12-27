-- Every email the back end sends, once each. The key names the message, so the same one is never kept twice.
-- Address and words are here only until they are no longer needed (src/messages/sending.ts). What stays says that
-- a message went out, not to whom or what.
create table messages.mails (
  id bigint generated always as identity primary key,
  key text not null unique,
  shop text not null,
  -- "sending" is a lease that nobody else ever takes over: a worker that stopped in the middle leaves it for a person.
  state text not null default 'waiting' check (state in ('waiting', 'sending', 'sent', 'failed')),
  address text, subject text, words text,
  -- The mail service's number or the name of the fault, never its words: those can hold the address.
  problem text,
  made_at timestamptz not null default now(),
  began_at timestamptz,
  done_at timestamptz,
  check (state <> 'waiting' or (address is not null and subject is not null and words is not null))
);
create index mails_waiting on messages.mails (id) where state = 'waiting';
create index mails_to_empty on messages.mails (made_at) where address is not null;

-- What another area may do here, inside its own transaction. It can't read an address or words back.
create function messages.add_mail(key text, shop text, address text, subject text, words text) returns void
  language sql security definer set search_path = messages, pg_temp
  as $$ insert into messages.mails (key, shop, address, subject, words) values ($1, $2, $3, $4, $5) on conflict (key) do nothing $$;

-- After ten minutes nobody waits for an answer of the mail service any more: it may have gone out or not.
create function messages.mail_states(keys text[]) returns table (key text, state text)
  language sql stable security definer set search_path = messages, pg_temp
  as $$ select m.key, case when m.state = 'sending' and m.began_at < now() - interval '10 minutes' then 'unsure' else m.state end from messages.mails m where m.key = any($1) $$;

-- Lets go of a message that did not go out, or perhaps not, so that a person can have it sent again. False: it is waiting, on its way or sent.
create function messages.let_go(key text) returns boolean
  language sql security definer set search_path = messages, pg_temp
  as $$
    delete from messages.mails m where m.key = $1 and (m.state = 'failed' or (m.state = 'sending' and m.began_at < now() - interval '10 minutes'));
    select not exists (select 1 from messages.mails m where m.key = $1)
  $$;

-- Gives back what nobody has begun to send, of every shop but these.
create function messages.take_back(beginning text, but text[]) returns setof text
  language sql security definer set search_path = messages, pg_temp
  as $$ delete from messages.mails m where m.state = 'waiting' and starts_with(m.key, $1) and m.shop <> all($2) returning m.key $$;

-- For a customer whose data is deleted. What waits is then never sent.
create function messages.forget_mails(keys text[]) returns void
  language sql security definer set search_path = messages, pg_temp
  as $$ delete from messages.mails m where m.key = any($1) $$;

revoke all on all functions in schema messages from public;
-- Who may send. Another area gets the same in a new file, together with its line in tests/areas.test.ts.
grant usage on schema messages to backend_service;
grant execute on all functions in schema messages to backend_service;
