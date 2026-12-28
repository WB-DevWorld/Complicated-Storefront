-- Fair turns (platform/events.ts). `lane`: the kind of work, each with places of its own in a worker. `turn`: whose job
-- it is, a business where that is known. Workers go round the turns, so one business with many jobs holds up only itself.
alter table platform.jobs add column lane text not null default 'usual', add column turn text not null default '';
create index jobs_turns on platform.jobs (lane, turn, run_after, id) where done_at is null and gave_up_at is null;

-- Still the only way for an area to leave a job. The older one stays while an older release may be running beside this one.
create function platform.add_job(handler text, said jsonb, lane text, turn text) returns void
  language sql security definer set search_path = platform, pg_temp
  as $$ insert into platform.jobs (handler, said, lane, turn) values (handler, said, lane, coalesce(turn, '')) $$;
revoke all on function platform.add_job(text, jsonb, text, text) from public;
