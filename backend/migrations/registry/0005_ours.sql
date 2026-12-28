-- One of the companies of the platform's owner. Only the owner says so, and nothing says it by itself.
alter table registry.businesses add column ours boolean not null default false;
