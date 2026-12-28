-- Emails that a shop writes and nobody typed, such as the one about an order: with an HTML part and marked as automatic.
-- Unlike an answer, nobody looks after one that failed. So it is tried again by itself while the mail service says
-- "later", stops when it says "never" (refused) or when it is too old to be of use (late), and then keeps nothing but the fact.
alter table messages.mails
  add column html text,
  add column automatic boolean not null default false,
  add column tries int not null default 0,
  -- Not before this moment.
  add column try_at timestamptz,
  drop constraint mails_state_check,
  add constraint mails_state_check check (state in ('waiting', 'sending', 'sent', 'failed', 'refused', 'late'));
