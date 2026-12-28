-- What the dashboard had before this area kept it, moved here once (backend/src/platform/carry.ts). One row, once that began.
create table service.carried (
  the_one boolean primary key default true check (the_one),
  -- The dashboard's fingerprint of its lists. With another one it has gone on by itself since.
  print text not null,
  -- Empty while it is still coming. Until then nobody uses what is here.
  done_at timestamptz
);
-- So that new numbers go on after those that were moved.
grant update on sequence service.wants_id_seq, service.requests_id_seq, service.request_messages_id_seq, service.want_lines_id_seq to backend_service;
