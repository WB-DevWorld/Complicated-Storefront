# No shared sign-in door: AccessLobby reviews every shop

Decided by AccessLobby's owner, 28 December 2026 ([their answer](https://github.com/WB-DevWorld/AccessLobby/issues/431)). **The door is taken out of the code. No shop ever used it.**

**Context.** Every shop's address needs a registration of its own at AccessLobby: a DNS record, a request and a person who checks it. That is slow for a store that a business opens by itself. So we built one door for the whole platform, with one registration: a shop sent its customers there, and got a finished sign-in back as a pass for that shop and that browser.

**Decision.** AccessLobby goes on reviewing each shop ([PLT-001](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/handoff/decisions/PLT-001.md)).

| Shop | Customers' accounts |
|---|---|
| Of the owner's own companies | A registration for each address. It can open and sell to guests at once; accounts start when the review is done. File the request as soon as the address is known |
| Of an outside company | None for now: guests only. AccessLobby's rules for outside apps aren't open yet, and there is no date |

**What follows.**

- The dashboard prepares these requests and sends them when the platform owner presses a button ([how](../architecture/SIGN-IN.md#asking-for-accounts-of-a-new-shop)). Built, not switched on, and not tried with the real AccessLobby yet.
- Don't promise customer accounts in what we say or sell to businesses that open a store.
- Businesses, their staff and sellers aren't touched: they sign in at the dashboard, which has its own registration.
- Think again when AccessLobby opens its rules for outside apps.

**If anybody proposes a door again**, start from what AccessLobby's team found in ours: whoever holds a shop's domain can put a server of their own in front of ours, and see all that the browser sends there ([lesson](../../LESSONS_LEARNED.md#our-code-ran-everywhere-and-the-domain-still-wasnt-ours)). So the door itself must ask the person first, a pass must work once, the door needs a key of its own, and one shop must be stoppable alone. That version is in the first commits of [PR 358](https://github.com/WB-DevWorld/Complicated-Storefront/pull/358), and passed 20 of 20 steps with AccessLobby's staging sign-in.
