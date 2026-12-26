create table platform.jobs (
  id bigint generated always as identity primary key,
  handler text not null,
  said jsonb not null,
  attempts integer not null default 0,
  run_after timestamptz not null default now(),
  made_at timestamptz not null default now(),
  done_at timestamptz,
  gave_up_at timestamptz,
  problem text
);
create index jobs_due on platform.jobs (run_after, id) where done_at is null and gave_up_at is null;

-- The only way for an area to leave a job. It can't read or change the jobs of others.
create function platform.add_job(handler text, said jsonb) returns void
  language sql security definer set search_path = platform, pg_temp
  as $$ insert into platform.jobs (handler, said) values (handler, said) $$;
revoke all on function platform.add_job(text, jsonb) from public;
