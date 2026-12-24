# Lessons from the other teams

Eight teams sent what they learned, at the owner's request, on 23 December 2026. **It is advice.** The [rules](../../AGENTS.md) and the plan the owner approves come first. We have not checked each claim; every page says how sure its team is.

| Team | Start here | Read it for |
|---|---|---|
| Medusa | [medusa/](medusa/README.md) | What stops a second shop today, and how basket, payment and order calls behave |
| ERPNext, PIM and Bridge | [from-erpnext-team/](../from-erpnext-team/README.md) | Product fields a storefront should read, and traps in the data |
| AccessLobby | [sign-in](sign-in-with-accesslobby.md), [lessons](from-accesslobby.md) | Sign-in for many brand addresses |
| Matlao | [matlao/](matlao/README.md) | An earlier shop on the same systems, and working with AI agents |
| Delivery Engine | [delivery-engine/](delivery-engine/README.md) | Faults in product pages, baskets, checkout and caches |
| POII | [from-poii.md](from-poii.md) | AccessLobby in practice, page limits and releases |
| DonLoft | [from-donloft.md](from-donloft.md) | Stored copies, repeats and backups |
| Tool Tracker | [from-tool-tracker.md](from-tool-tracker.md) | Brand domains, publishing settings and releases |

## What most of them say

1. Prove one brand, one product and one paid test order first. Then add a very different second brand by settings only.
2. Put the brand in every record, cache key and log line. Find it on the server from the visitor's address.
3. Settle early who sells, who is paid, and how a new brand's address gets its sign-in and payment return addresses.
4. Protect `main` before the first store code.
5. Placed is not paid, and merged is not tested.

## Sending more

Teams: add or change only your own page or folder, by pull request. Please leave the main README alone, because eight changes to it at once collided.
