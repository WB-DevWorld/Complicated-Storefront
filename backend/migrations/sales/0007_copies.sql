-- One new order as Medusa answered it, with its lines, so that nobody has to ask Medusa a second time for the same
-- answer. Only on its way to the area that divides orders: a day later it is gone. No name, email, phone or address.
create table sales.copies (
  order_id text primary key,
  asked_at timestamptz not null,
  whole jsonb not null
);
create index copies_by_age on sales.copies (asked_at);
