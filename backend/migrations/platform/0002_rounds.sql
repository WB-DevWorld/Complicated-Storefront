-- When each regular piece of work was last begun, so that of several workers only one does it.
create table platform.rounds (
  name text primary key,
  began_at timestamptz not null
);
