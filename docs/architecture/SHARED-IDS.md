# One id for a business, in every system

**A proposal of 28 December 2026. AccessLobby and CETECH Medusa have answered and object to nothing. The ERPNext team is not asked yet.** It is one page for three teams. Answers of 28 December: AccessLobby ([their issue 432](https://github.com/WB-DevWorld/AccessLobby/issues/432)) and CETECH Medusa ([their issue 95](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95#issuecomment-8151910089)). The ERPNext team is asked when their opening is over.

## The problem

One company has four names today: an organization in AccessLobby, a sales channel in Medusa, a Company in ERPNext, and a brand in our dashboard. Nobody can say for sure that two of them are the same. People match them by the name they read, and two companies can have the same name, or one can change it.

## What we propose

1. **Each system keeps its own id.** Nobody changes a key, a table or a login for this.
2. **Our back end's registry gives each business and each store one id** that never changes, never means anything and is never used again: `biz_` or `sto_` and a UUID. For whoever has such a record already, nothing is made anew: we only write down that the two are the same.
3. **The registry keeps the list of who is who:** one row for each system, with that system's own id. `accesslobby / organization / …`, `medusa / sales_channel / …`, `erpnext / company / …`. One of theirs belongs to one of ours, and the other way round. The database refuses a second.
4. **Each system may keep ours beside its own record,** as a plain field that people can't edit. It is a help for finding, and never a proof of a right.
5. **Staging and production are two worlds.** Each has its own registry, its own AccessLobby and its own Medusa, and each of them makes its own ids. So every id on this page, ours too, counts on one server only. A registry never holds an id of the other server, and nobody copies one across. A business that is on both has two ids of ours.
6. **A person is AccessLobby's number,** everywhere, and is kept nowhere else as anything but that number.

| System | Its id that we write down | Where ours can stand there |
|---|---|---|
| AccessLobby | The organization's id | A field of the organization |
| Medusa | The sales channel's id (`sc_…`), one for each store | `metadata.core.store` of the channel. The back end writes it when it makes a channel (`backend/src/engine/kinds/channel.ts`, switched off), and leaves what others wrote beside it |
| ERPNext | The Company's name, which is its key there | A read-only field on Company. A renamed Company tells us, or we find it by our id |

## What each team said, and what would come later

| Team | Answer | Later, when it suits them |
|---|---|---|
| AccessLobby | An organization's id is random, never changes and is never used again, also after it is closed. An app of an outside company may get private ids instead of these. Our own shops don't | Pass our id along with an organization somebody chose, as a label and never as proof of a right. To agree first: who may write it. They suggest only our platform's own service, for organizations that accepted it. No work is planned |
| Medusa | A channel's id is made anew on each server, and staging's data is never copied to production. Nothing of theirs uses the metadata we asked about. Add to a channel's metadata, never replace it | Nothing |
| ERPNext | Not asked yet: what happens to a Company's name when it is renamed, and who may do it? | Add the read-only field on Company |

**Until all three have said yes, each of us goes on as today.** The registry works without it: it only knows fewer names.

## A business is an organization at AccessLobby

**A rule of the owner since 2 January 2027, passed on by AccessLobby's team:** an account that is neither a person nor an AI is an organization on AccessLobby. Below is how we read it for our records. Nothing of it is built, and nothing is switched on for it.

| Our record | Its organization |
|---|---|
| A business (`biz_`), which is a brand in the dashboard | One of its own. It owns stores, sells, is paid and has people |
| A store (`sto_`) and a seller's place (`plc_`) | None. Each belongs to a business. A shop at AccessLobby is a registered app, which is something else |
| A company that buys with a trade account | One of its own. The approval is tied to its id |
| A referral partner | None, as long as partners don't sign in |

- **AccessLobby says who belongs to a company. We say what each person may do here.** Membership gives no right in an app, so [our rights](BACK-END.md#who-may-do-what) and their pages stay. Whoever owns a whole business here should be an owner or administrator there. Helpers of one store or place need not be members.
- **The place for the id is there** (`registry.names`, one organization for each business), and no code fills it yet. The three ways in which a business begins are the dashboard's brands, [opening a store](OPENING-A-STORE.md) and [approving a seller](SELLERS.md).
- **Before the first outside business is approved on a live system,** its application should bring the organization. Only the id that AccessLobby's server answers counts, never one from a form, and the person has to be an owner or administrator there.
- **An organization doesn't show that a company was checked.** Our own check of a seller stays.
- **When AccessLobby doesn't answer,** nobody gains or loses anything here.
- **Still to settle:** two brands of one company are two businesses today, and the database takes an organization only once. And an app reads only the one organization a person chose, as it was at sign-in, so we wouldn't notice that somebody left.

## What this is not

No shared database, no shared login, and no question that one system must ask another while a customer waits. A wrong or missing match stops nothing from being sold: a person sees it on a list.

Code: `registry.names` in `backend/migrations/registry/0001_registry.sql`. More: [the back end](BACK-END.md#businesses-stores-and-seller-places).
