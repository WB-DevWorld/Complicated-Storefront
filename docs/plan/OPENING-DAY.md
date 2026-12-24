# The opening on Monday 28 December, step by step

One order of steps for the CETECH shop, across all teams, from the choice of a server to the first real order refunded. Written on 24 December 2026, 21:40 Ghana time, from the teams' own notes. Medusa corrected its steps at 21:46; ERPNext is asked. How far each step is stands in [the status](../status/LAUNCH-STATUS.md), and what we still wait for in [its list for each team](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md#what-we-need-from-each-team-for-monday).

**A day or an hour is written here only where a team gave one.** "Proposed" means that the owner or another team hasn't confirmed it. Matlao opens the same day, with its own steps in [CETECH_Medusa issue 52](https://github.com/WB-DevWorld/CETECH_Medusa/issues/52). Nothing here changes them.

**Until step 9:** no order on production Medusa except the agreed practice order, and no promotions there.

## Before Monday

| # | Step | Who | What must be true before | How to see that it worked | How to go back |
|---|---|---|---|---|---|
| 1 | Choose the production server for our shop. By Saturday 26 December, by our estimate | The owner | | The choice is in the status page | Choose another; nothing runs there yet |
| 2 | Set up the shop there, closed to the public. We estimate 2 to 4 hours | Storefront; the owner types the secret values | Step 1. DNS name `intl.cetechbpa.com` | `/healthz` answers 200 with the release we meant, and the product pages open there. `cetechbpa.com/intl` still answers 404 | Stop the service. No customer sees it ([runbook](../runbooks/HOSTING.md#production)) |
| 3 | Confirm the Ghana delivery prices. By Saturday 26 December, 18:00 | The owner, asked by the [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285) | | The five choices show the confirmed prices in the closed shop | Medusa sets the earlier prices again; our code doesn't change |
| 4 | Medusa's own production update: the promotion repair and a restart setting | Medusa | The owner's yes | Its health address and its checks, written on [issue 78](https://github.com/WB-DevWorld/CETECH_Medusa/issues/78) | Medusa deploys the earlier version, one server at a time. No database change is in it |
| 5 | Add CETECH Ghana to our channel on production | Medusa | Passed on staging; the owner's yes | A basket in the closed shop shows one company's delivery choices, not both | The same command with `ACTION=remove`. Baskets that already hold its goods must be filled again |
| 6 | Real costs filled in, goods counted, pages reviewed and approved. Friday and Saturday (proposed) | The owner and the shop's staff | | ERPNext names the products that are ready on [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116) | A product that isn't ready comes later. No other step waits for it |
| 7 | ERPNext's last production update. Sunday 27 December, in the morning, about 20 minutes (proposed; the owner hasn't confirmed the day) | ERPNext, PIM and Bridge | Staging and a rehearsal passed. Its work closes on Friday, 20:00 | Its team writes "finished" with its checks | Its backup and the earlier version, by its own runbook |
| 8 | Products, prices, stock and tax lines go to production Medusa, and are checked and published. Sunday, after step 7. Products may go earlier, as drafts | ERPNext and the Bridge, then Medusa | Steps 5, 6 and 7. The channel lines are set, so that each product shows only in the shop it is meant for | In the closed shop: the right products, price, seller and stock, and none of the eight that stay on Matlao only | Medusa sets a product to draft, and ERPNext bars it from sale too, or the Bridge may send it again |

**Go or no-go, Sunday evening (our proposal):** the owner decides, from this page. A part that isn't proven stays switched off.

## Monday 28 December

| # | Step | Who | What must be true before | How to see that it worked | How to go back |
|---|---|---|---|---|---|
| 9 | One practice order in our closed shop, in the morning (proposed), paid with **Paystack's test card**: production Medusa still has the test key then. No real money | Storefront, with a person who pays; Medusa | Steps 2, 7 and 8. ERPNext wrote that it is ready for the order. **Our return address is already on production Medusa:** the owner types it, and Medusa deploys its three servers | The customer comes back to our page, and one paid order is in Medusa, with the right seller, tax, delivery and total | Cancel the order in Medusa: that refunds it and frees the stock |
| 10 | Read that order into ERPNext, then refund it | ERPNext and Medusa | Step 9 | One draft order for the right company, with the same total. Then the refund in Medusa and in the books | Order reading goes off again. Orders wait in Medusa and aren't lost |
| 11 | Type the live Paystack key and its live message address (webhook) on production Medusa, and our final return address, `https://cetechbpa.com/intl/payment/return`. **One step for both shops:** they share one key | The owner, with Medusa | Steps 9 and 10, **and Matlao's practice order too**: afterwards no test card works in either shop. The owner's word | Medusa opens Paystack's live page for our channel, labelled CETECH | For our shop alone: empty our return address and deploy. New payments are refused, and those already started still become orders. The test key back would stop both shops |
| 12 | Switch on `cetechbpa.com/intl` | Storefront | Step 2. The owner's yes: it changes the live website | The country page opens there, and `/gh` is unchanged. The workflow checks both, and switches itself off if one fails | The same workflow, `off`. `/intl` answers 404 again, as before |
| 13 | Open payment in Ghana ([how](OPENING-THE-CETECH-SHOP.md)) | Storefront | Steps 11 and 12. The owner's yes to payment | The payment step offers card and Mobile Money through Paystack | Close payment ([how](OPENING-THE-CETECH-SHOP.md)). Orders already placed stay in Medusa |
| 14 | One small real order, paid with real money, then refunded | A person of the shop; Medusa; ERPNext | Step 13 | Money received, one order in Medusa, one in ERPNext, the customer back on our page, and the refund arrived | Close payment as in step 13, and refund |
| 15 | Say that the shop is open | The owner | Step 14 | The status page says "open" with the time | Step 13's or step 12's way back |

## Stays off on Monday

| What | Until |
|---|---|
| Packs of several units | Medusa writes on [issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63) that its check is live |
| Quantity prices | Our test with ERPNext's practice product has passed on staging. Then the Bridge switches them on for our shop only |
| Promotions and discount codes | Medusa's repair is on production |
| Paying the rider for delivery | Staff and riders have written steps, and the owner has said yes |
| Sales outside Ghana | Dollar prices, delivery prices and a way to pay exist |

## The first days

If somebody pays while the last piece sells out, there is no order and no automatic refund. Medusa compares Paystack with its orders every 15 minutes and alerts staff, who refund in Paystack.

## Not settled

1. **How the closed shop gets its customer back from Paystack in step 9.** On production our server sends anybody who doesn't come through `cetechbpa.com/intl` to that address, which is not switched on until step 12. The hosting thread decides, and gives Medusa the exact return address.
2. How the Bridge takes one payment for goods of both companies. ERPNext answers on 25 December. Until then a person checks each such order.
3. Who is called when something breaks on Monday. Medusa's alerts reach the owner, but no person is named there who is called out (Medusa, 24 December, 21:46).
4. The hour of steps 7 and 9.
