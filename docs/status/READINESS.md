# What must work before the first sale, and who owes it

**Shortened on 28 December 2026, 09:20 Ghana time (UTC).** The full list of tasks for January 2028 is now one tracker in the owner's project, and it is private. This page keeps what other teams need from it: the musts, who owes them, and what can start now. The long list that stood here, 37 rows checked on 25 to 27 December, is [in the history](https://github.com/WB-DevWorld/Complicated-Storefront/blob/bd27cd1575343d5302f8e27275ecad8d1f2a393e/docs/status/READINESS.md); it isn't updated any more. What changes from hour to hour is in [the status](LAUNCH-STATUS.md).

**The dates.** The new CETECH shop at `cetechbpa.com/intl` opens in January 2028, with the whole platform (the owner, 27 December 2026, 17:27). On 28 December 2026, 09:08, the owner ordered the building for it to start now. The present shop at `/gh`, Matlao and ERPNext's production update have their own dates on their teams' pages.

## The shortest safe way to the first sale

**The verdict: NOT READY.** Nobody has yet paid in our shop, on staging or anywhere else. It becomes ready for a controlled first sale when these eleven points are done. The numbers are those of the private tracker.

| # | What | Who owes it | State on 28 December |
|---|---|---|---|
| M1 | One order in our shop on staging, paid with Paystack's test card, arriving in ERPNext's staging for the right company and total; then its refund and credit note | A person who pays; then this project, Medusa and ERPNext | **Can be done now.** Walked up to Paystack's page only. The practice order is proposed for Thursday 7 January 2027, 10:00 UTC, not confirmed yet ([issue 206](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/206)) |
| M2 | The right seller on each product | ERPNext and Medusa | **Settled for the start** ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116)) |
| M3 | Goods: real cost, counted stock, checked by a second person. A few products are enough to begin | The owner and the shop's staff | Not done |
| M4 | ERPNext, PIM and Bridge on production, reading the shops' orders | ERPNext team | On staging: PIM 0.43.0 with Bridge 0.37.3. No new version was installed on production on 28 December (seen by Medusa, 13:20); that team is back on Wednesday 30 December in the evening. Reading our shop's orders comes with M7 and M10 |
| M5 | A production server for our shop | The owner, then this project | **Waits for the owner** |
| M6 | The contact, delivery and privacy pages | The owner approves the words | Drafts |
| M7 | Products, prices, stock and tax at production Medusa, then our check of every product | Bridge, Medusa, then this project | After M3 and M4 |
| M8 | Named people: who packs, who answers customers, who refunds, who is called when something breaks | The owner | No names |
| M9 | One member of staff takes the order of M1 through [the written steps](https://github.com/WB-DevWorld/Complicated-Storefront/blob/main/docs/runbooks/SENDING-ORDERS.md) | The owner names them | Not tried |
| M10 | On production: a practice order with the test key, then the live key, one small real order and its refund | The owner, Medusa, ERPNext, this project | Last: [the opening day](../plan/OPENING-DAY.md), steps 12 to 16 |
| M11 | A declined payment, then a good one on the same Paystack page, still makes an order | Medusa | Repaired, on staging and production ([pull request 99](https://github.com/WB-DevWorld/CETECH_Medusa/pull/99)). Open: a person tries it with Paystack's test cards |

**Must stay switched off until its repair is on both sides:** "Several Companies May Sell the Same Product" and the signed order messages at the Bridge ([Bridge issue 143](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/143)).

## What "after the opening" means now

Our documents say in 36 places that something waits until after the opening. That meant a few days; with January 2028 it would mean a year. **These no longer need to wait.** They go to staging first, each with its own tests. Medusa was asked on 28 December ([issue 95](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)); the Bridge and the PIM are asked after the opening of the WooCommerce shop on Thursday 31 December.

| What | Who | Next step |
|---|---|---|
| A promotion that ends while a customer pays (M11 of the requests), and the message for a placed order (M9) | Medusa | Promotions: live on staging and production since 26 Dec. Messages (paid, ready to collect, sent, cancelled, refunded): in Medusa's January release, sent once we say when we take them ([answer, 28 Dec](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)) |
| Finding a guest's order by number and phone; a guest's order in a later account; a new email address taken over from the sign-in | Medusa, then this shop | The first two are in Medusa's January release; the changed email comes in the one after it ([answer, 28 Dec](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)). Then we try both halves together. The link stays on Medusa's order; no new tables in our back end for it |
| "Collected" and "Ready to collect" | Medusa, Bridge | "Ready to collect" is in the January release, when the Bridge marks it. "Collected" has no message; it can be read on the order ([answer, 28 Dec](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)) |
| Hour and town checked by the system; single open days | Medusa | In the January release: the hour, single open days, and Greater Accra or not. The name of the town isn't checked ([answer, 28 Dec](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)). Then we read the open days |
| Categories sent to the shop; shared stock of packs and loose pieces | Bridge, Medusa | Ask for a date. Packs stay off until it is repaired. First settle with Medusa how two shops can use the same category address: in a local trial a second shop could not, and each shop's key saw all categories |
| Pictures that stay in our copies after they were taken down | This shop, later the PIM and Bridge | **Merged 27 Dec** ([328](https://github.com/WB-DevWorld/Complicated-Storefront/pull/328)), not on staging: copies are kept a day, not a year. Still open: a message from the Bridge when a picture is taken down |
| A copy of the dashboard's database before each release, made from outside | This project, hosting | **Merged 27 Dec** ([327](https://github.com/WB-DevWorld/Complicated-Storefront/pull/327)), not on staging. It protects from the second dashboard release on |
| Names and values of facts in each language | PIM, Bridge | Ask for a date |

Everything else waits for a word of the owner, a named person or real customers, or is being built in this project; the private tracker holds it.

## Keeping this page true

The status thread corrects a row when its proof changes. Other teams: a wrong row is a fault. Write it on [our issues](https://github.com/WB-DevWorld/Complicated-Storefront/issues).
