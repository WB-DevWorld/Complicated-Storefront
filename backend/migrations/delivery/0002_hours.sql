-- Until when a customer orders for the day that a way of delivery promises, and the weekdays without delivery.
alter table delivery.options
  add column before text check (before ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column off_days text[] not null default '{}' check (off_days <@ array['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] and cardinality(off_days) < 7);
