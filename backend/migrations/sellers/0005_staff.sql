-- Where emails go about what waits for a decision: one address for the store's staff and one for the platform's.
-- Empty: none are sent. `…_told_at`: when the last one was written, because there is at most one each day.
alter table sellers.stores
  add store_inbox text check (length(store_inbox) <= 254), add store_told_at timestamptz(3),
  add platform_inbox text check (length(platform_inbox) <= 254), add platform_told_at timestamptz(3);
