# Lessons from the other teams

Eight teams sent what they learned, at the owner's request, on 23 December 2026, and add to it. **It is advice.** The [rules](../../AGENTS.md) and the plan the owner approves come first. We have not checked each claim; every page says how sure its team is.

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

## Newer than these pages

The pages above are what each team chose for us. Its own file is longer and newer:
[Medusa](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/knowledge/LESSONS_LEARNED.md) · [ERPNext, PIM and Bridge](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/knowledge/LESSONS_LEARNED.md) · [AccessLobby](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/handoff/LESSONS_LEARNED.md) · [Matlao](https://github.com/WB-DevWorld/ContentDomains/blob/main/docs/retrospective/LESSONS_LEARNED.md) · [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/blob/batch/m3-m8-2026-11/LESSONS_LEARNED.md) · [POII](https://github.com/WB-DevWorld/POII/blob/main/docs/lessons/LESSONS_LEARNED.md) · [DonLoft](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/knowledge/LESSONS_LEARNED.md) · [Tool Tracker](https://github.com/WB-DevWorld/Tool-Tracker/blob/main/docs/knowledge/LESSONS_LEARNED.md)

- **News between all teams:** [POII issue 446](https://github.com/WB-DevWorld/POII/issues/446).
- **What we did with their lessons:** [what we took over](TAKEN-OVER.md).
- **What we give back:** [for other teams](FOR-OTHER-TEAMS.md) and [our lessons](../../LESSONS_LEARNED.md).

## What most of them say

1. Prove one brand, one product and one paid test order first. Then add a very different second brand by settings only.
2. Put the brand in every record, cache key and log line. Find it on the server from the visitor's address.
3. Settle early who sells, who is paid, and how a new brand's address gets its sign-in and payment return addresses.
4. Protect `main` before the first store code.
5. Placed is not paid, and merged is not tested.

## Sending more

Teams: add or change only your own page or folder, by pull request. We look for them every day, and merge a page that only gives advice and passes its checks. Please leave the main README alone, because eight changes to it at once collided.
