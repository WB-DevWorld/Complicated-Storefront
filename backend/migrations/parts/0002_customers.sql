-- What a customer says beside the reason, for the seller. Emptied half a year after the return ended.
alter table parts.returns add column note text check (length(note) between 1 and 1000),
  add column condition text check (condition in ('not_here', 'unopened', 'opened', 'damaged'));

-- A form that was sent twice does its work once: the second press gets the first one's answer. Kept for 30 days.
create table parts.presses (
  part text not null, business platform.business_id not null, host platform.business_id not null, store platform.store_id not null, place platform.place_id not null,
  -- key: made by the page with the form. print: of what was asked for, so that the same key can't stand for something else.
  key uuid not null, print text not null, answer jsonb not null,
  at timestamptz not null default now(),
  primary key (part, key),
  foreign key (part, business, host, store, place) references parts.parts (id, business, host, store, place) on update cascade
);
create index presses_by_age on parts.presses (at);
select platform.wall('parts.presses'::regclass);
