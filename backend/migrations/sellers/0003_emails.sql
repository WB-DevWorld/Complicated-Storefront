-- Whether sellers of this store get emails about orders, returns and payouts, and since when. What happened before is never told.
alter table sellers.stores add column emails boolean not null default false, add column emails_at timestamptz(3), add check (not emails or emails_at is not null);
-- In which language a seller gets emails. Empty: by the country.
alter table sellers.applications add column lang text check (lang in ('en', 'fr'));
