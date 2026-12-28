-- What a store owes the platform for its plan, on an account of its own: it is never kept back from the store's sales.
alter table ledger.entries drop constraint entries_kind_check, add constraint entries_kind_check check (kind in ('sale', 'share', 'fee', 'refund', 'taken_back', 'set_aside', 'paid_out', 'given_back', 'correction', 'plan_charge', 'plan_paid', 'plan_waived'));
alter table ledger.lines drop constraint lines_account_check, add constraint lines_account_check check (account in ('main', 'cash', 'place', 'store', 'platform', 'on_its_way', 'plan'));
