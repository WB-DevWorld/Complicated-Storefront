# One id for a business, in every system

**A proposal of 28 December 2026. Nobody has agreed to it yet.** It is one page for three teams. Asked on 28 December: AccessLobby ([their issue 432](https://github.com/WB-DevWorld/AccessLobby/issues/432)) and CETECH Medusa ([their issue 95](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95#issuecomment-8151910089)). The ERPNext team is asked later, when their opening is over.

## The problem

One company has four names today: an organization in AccessLobby, a sales channel in Medusa, a Company in ERPNext, and a brand in our dashboard. Nobody can say for sure that two of them are the same. People match them by the name they read, and two companies can have the same name, or one can change it.

## What we propose

1. **Each system keeps its own id.** Nobody changes a key, a table or a login for this.
2. **Our back end's registry gives each business and each store one id** that never changes, never means anything and is never used again: `biz_` or `sto_` and a UUID. For whoever has such a record already, nothing is made anew: we only write down that the two are the same.
3. **The registry keeps the list of who is who:** one row for each system, with that system's own id. `accesslobby / organization / …`, `medusa / sales_channel / …`, `erpnext / company / …`. One of theirs belongs to one of ours, and the other way round. The database refuses a second.
4. **Each system may keep ours beside its own record,** as a plain field that people can't edit. It is a help for finding, and never a proof of a right.
5. **A person is AccessLobby's number,** everywhere, and is kept nowhere else as anything but that number.

| System | Its id that we write down | Where ours can stand there |
|---|---|---|
| AccessLobby | The organization's id | A field of the organization |
| Medusa | The sales channel's id (`sc_…`), one for each store | `metadata.store_id` and `metadata.business_id` of the channel |
| ERPNext | The Company's name, which is its key there | A read-only field on Company. A renamed Company tells us, or we find it by our id |

## What each team would do

| Team | Now | Later, when it suits you |
|---|---|---|
| AccessLobby | Say whether an organization's id can ever change or be used again | Pass our id along with an organization somebody chose |
| Medusa | Say whether a channel's id stays when it is copied from staging to production | Nothing: our own code writes the metadata when it makes a channel |
| ERPNext | Say what happens to a Company's name when it is renamed, and who may do it | Add the read-only field on Company |

**Until all three have said yes, each of us goes on as today.** The registry works without it: it only knows fewer names.

## What this is not

No shared database, no shared login, and no question that one system must ask another while a customer waits. A wrong or missing match stops nothing from being sold: a person sees it on a list.

Code: `registry.names` in `backend/migrations/registry/0001_registry.sql`. More: [the back end](BACK-END.md#businesses-stores-and-seller-places).
