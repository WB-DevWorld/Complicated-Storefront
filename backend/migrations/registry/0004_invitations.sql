-- What the person is called at AccessLobby, for whoever decides about the people there. Empty until they were here themselves.
alter table registry.people add column name text check (length(name) between 1 and 300);

-- A link that gives one person something here. The database keeps only its fingerprint.
create table registry.invitations (
  id bigint generated always as identity primary key,
  print text not null unique,
  business platform.business_id not null references registry.businesses,
  store platform.store_id,
  place platform.place_id,
  owner boolean not null default false,
  rights text[] not null default '{}',
  last_day date,
  -- For whoever wrote it, to tell the open ones apart.
  note text check (length(note) between 1 and 80),
  -- When this person may no longer give it, the link is worth nothing.
  by_person text not null,
  by_name text not null check (length(by_name) between 1 and 300),
  made_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  withdrawn_at timestamptz,
  check (store is null or place is null),
  check (not owner or (rights = '{}' and last_day is null)),
  foreign key (store, business) references registry.stores (id, business) on update cascade,
  foreign key (place, business) references registry.places (id, business) on update cascade
);
create index invitations_of_business on registry.invitations (business);
select platform.wall('registry.invitations');
