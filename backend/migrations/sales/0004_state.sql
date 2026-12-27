-- What staff see of an order: the number people say, and Medusa's own words for the order and its payment.
alter table sales.orders
  add column number integer,
  add column status text,
  add column payment text;
