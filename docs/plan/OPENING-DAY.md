# The opening on Monday 28 December, step by step

<<<<<<< HEAD
One order of steps for the CETECH shop, across all teams, from the choice of a server to the first real order refunded. Written on 24 December 2026, 21:40 Ghana time, from the teams' own notes. Medusa corrected its steps at 21:46; ERPNext is asked. At 21:55 the steps for testers, for closing payment and for the load test came in; their tools are in [PR 158](https://github.com/WB-DevWorld/Complicated-Storefront/pull/158), not merged yet. How far each step is stands in [the status](../status/LAUNCH-STATUS.md), and what we still wait for in [its list for each team](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md#what-we-need-from-each-team-for-monday).

**A day or an hour is written here only where a team gave one.** "Proposed" means that the owner or another team hasn't confirmed it. Matlao opens the same day, with its own steps in [CETECH_Medusa issue 52](https://github.com/WB-DevWorld/CETECH_Medusa/issues/52). Nothing here changes them.

**Until step 12:** no order on production Medusa except the agreed practice order, and no promotions there.
=======
One order of steps for the CETECH shop, across all teams, from the choice of a server to the first real order refunded. Written on 24 December 2026, 21:40 Ghana time, from the teams' own notes. How far each step is stands in [the status](../status/LAUNCH-STATUS.md), and what we still wait for in [its list for each team](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md#what-we-need-from-each-team-for-monday).

**A day or an hour is written here only where a team gave one.** "Proposed" means that the owner or another team hasn't confirmed it. Matlao opens the same day, with its own steps in [CETECH_Medusa issue 52](https://github.com/WB-DevWorld/CETECH_Medusa/issues/52). Nothing here changes them.

**Until step 9:** no order on production Medusa except the agreed practice order, and no promotions there.
>>>>>>> origin/main

## Before Monday

| # | Step | Who | What must be true before | How to see that it worked | How to go back |
|---|---|---|---|---|---|
| 1 | Choose the production server for our shop. By Saturday 26 December, by our estimate | The owner | | The choice is in the status page | Choose another; nothing runs there yet |
<<<<<<< HEAD
| 2 | Set up the shop there, closed to the public. We estimate 2 to 4 hours | Storefront; the owner types the secret values, the tester's key among them | Step 1. DNS name `intl.cetechbpa.com` | `/healthz` answers 200 with the release we meant, and the product pages open there. `cetechbpa.com/intl` still answers 404 | Stop the service. No customer sees it ([runbook](../runbooks/HOSTING.md#production)) |
| 3 | Confirm the Ghana delivery prices. By Saturday 26 December, 18:00 | The owner, asked by the [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285) | | The five choices show the confirmed prices in the closed shop | Medusa sets the earlier prices again; our code doesn't change |
| 4 | Medusa's own production update: the promotion repair and a restart setting | Medusa | The owner's yes | Its health address and its checks, written on [issue 78](https://github.com/WB-DevWorld/CETECH_Medusa/issues/78) | Medusa deploys the earlier version, one server at a time. No database change is in it |
| 5 | Add CETECH Ghana to our channel on production | Medusa | Passed on staging; the owner's yes | A basket in the closed shop shows one company's delivery choices, not both | The same command with `ACTION=remove`. Baskets that already hold its goods must be filled again |
| 6 | Real costs filled in, goods counted, pages reviewed and approved. Friday and Saturday (proposed) | The owner and the shop's staff | | ERPNext names the products that are ready on [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116) | A product that isn't ready comes later. No other step waits for it |
| 7 | ERPNext's last production update. Sunday 27 December, in the morning, about 20 minutes (proposed; the owner hasn't confirmed the day) | ERPNext, PIM and Bridge | Staging and a rehearsal passed. Its work closes on Friday, 20:00 | Its team writes "finished" with its checks | Its backup and the earlier version, by its own runbook |
| 8 | Products, prices, stock and tax lines go to production Medusa, and are checked and published. Sunday, after step 7. Products may go earlier, as drafts | ERPNext and the Bridge, then Medusa | Steps 5, 6 and 7. The channel lines are set, so that each product shows only in the shop it is meant for | In the closed shop: the right products, price, seller and stock, and none of the eight that stay on Matlao only | Medusa sets a product to draft, and ERPNext bars it from sale too, or the Bridge may send it again |
| 9 | Load test on the closed shop: 10, 25, then 50 people reading | Storefront, by hand | Steps 2 and 8. A time that the owner and Medusa agree to | Fewer than 1 in 100 requests fail, and fewer than 1 in 20 pages are slow | It stops by itself at those limits. If it fails: a larger server |
| 10 | Our final return address, `https://cetechbpa.com/intl/payment/return`, on production Medusa | The owner types it; Medusa deploys its three servers | Step 4 | A payment from our channel starts instead of being refused | Empty it and deploy |
| 11 | Open `cetechbpa.com/intl` **for testers only,** and release the shop's record with payment open | Storefront | Steps 2 and 10. The owner's yes twice: our small Worker goes in front of the live website, and payment opens | A browser with the tester's key sees the shop there. Everybody else still gets 404, and `/gh` is unchanged | The same workflow, `off`; payment: "Close or open payment", `close` |
=======
| 2 | Set up the shop there, closed to the public. We estimate 2 to 4 hours | Storefront; the owner types the secret values | Step 1. DNS name `intl.cetechbpa.com` | `/healthz` answers 200 with the release we meant, and the product pages open there. `cetechbpa.com/intl` still answers 404 | Stop the service. No customer sees it ([runbook](../runbooks/HOSTING.md#production)) |
| 3 | Confirm the Ghana delivery prices. By Saturday 26 December, 18:00 | The owner, asked by the [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285) | | The five choices show the confirmed prices in the closed shop | Medusa sets the earlier prices again; our code doesn't change |
| 4 | Medusa's own production update, with the promotion repair | Medusa | The owner's yes | Its health address and its checks, written on [issue 78](https://github.com/WB-DevWorld/CETECH_Medusa/issues/78) | Medusa's own way back |
| 5 | Add CETECH Ghana to our channel on production | Medusa | Passed on staging; the owner's yes | A basket in the closed shop shows one company's delivery choices, not both | Medusa undoes it with the same command |
| 6 | Real costs filled in, goods counted, pages reviewed and approved. Friday and Saturday (proposed) | The owner and the shop's staff | | ERPNext names the products that are ready on [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116) | A product that isn't ready comes later. No other step waits for it |
| 7 | ERPNext's last production update. Sunday 27 December, in the morning, about 20 minutes (proposed; the owner hasn't confirmed the day) | ERPNext, PIM and Bridge | Staging and a rehearsal passed. Its work closes on Friday, 20:00 | Its team writes "finished" with its checks | Its backup and the earlier version, by its own runbook |
| 8 | Products, prices, stock and tax lines go to production Medusa, and are checked and published. Sunday, after step 7. Products may go earlier, as drafts | ERPNext and the Bridge, then Medusa | Steps 5, 6 and 7. The channel lines are set, so that each product shows only in the shop it is meant for | In the closed shop: the right products, price, seller and stock, and none of the eight that stay on Matlao only | ERPNext bars a product from sale, or Medusa unpublishes it |
>>>>>>> origin/main

**Go or no-go, Sunday evening (our proposal):** the owner decides, from this page. A part that isn't proven stays switched off.

## Monday 28 December

| # | Step | Who | What must be true before | How to see that it worked | How to go back |
|---|---|---|---|---|---|
<<<<<<< HEAD
| 12 | One practice order in our shop, in the morning (proposed), paid with **Paystack's test card**: production Medusa still has the test key then. No real money | Storefront, with a tester who pays, in one browser from start to end; Medusa | Steps 7, 8 and 11. ERPNext wrote that it is ready for the order | The tester comes back to our page, and one paid order is in Medusa, with the right seller, tax, delivery and total | Cancel the order in Medusa: that refunds it and frees the stock |
| 13 | Read that order into ERPNext, then refund it | ERPNext and Medusa | Step 12 | One draft order for the right company, with the same total. Then the refund in Medusa and in the books | Order reading goes off again. Orders wait in Medusa and aren't lost |
| 14 | Close payment in our shop. Then the live Paystack key and its live message address (webhook) on production Medusa. **One step for both shops:** they share one key | Storefront closes; the owner types, with Medusa | Steps 12 and 13, **and Matlao's practice order too**: afterwards no test card works in either shop. The owner's word | Our payment step says that payment is closed. Medusa's readiness check passes | For our shop alone: payment stays closed, or our return address is emptied. Payments already started still become orders. The test key back would stop both shops |
| 15 | Run "Checks before opening", then open `cetechbpa.com/intl` for everybody. The same switch adds the shop's lines for search engines, its sitemap among them, to `cetechbpa.com/robots.txt` as it goes out; the website's own file isn't edited | Storefront | Step 11. The owner's yes, to both: `/intl`, and those lines | Every check passes. The country page opens for anybody, `/gh` is unchanged, and `robots.txt` holds the shop's lines. The workflow switches itself off if one fails | The same workflow, `off`. `/intl` answers 404 again, and the lines are gone |
| 16 | Open payment in Ghana, for real money. It takes minutes and no release | Storefront | Steps 14 and 15. The owner's yes | The payment step offers card and Mobile Money through Paystack | "Close or open payment", `close`. Orders already placed stay in Medusa |
| 17 | One small real order, paid with real money, then refunded | A person of the shop; Medusa; ERPNext | Step 16 | Money received, one order in Medusa, one in ERPNext, the customer back on our page, and the refund arrived | Close payment, and refund |
| 18 | Say that the shop is open | The owner | Step 17 | The status page says "open" with the time. After it, somebody submits `https://cetechbpa.com/intl/sitemap.xml` in Google Search Console and Bing | Close payment, or switch `/intl` off |
=======
| 9 | One practice order in our closed shop, in the morning (proposed). Its way of paying is **not agreed yet**, because the live key comes only in step 11 | Storefront, with a person who pays; Medusa | Steps 2, 7 and 8. ERPNext wrote that it is ready for the order | One order in Medusa, with the right seller, tax, delivery and total | Cancel it in Medusa |
| 10 | Read that order into ERPNext, then refund it | ERPNext and Medusa | Step 9 | One draft order for the right company, with the same total. Then the refund in Medusa and in the books | Order reading goes off again. Orders wait in Medusa and aren't lost |
| 11 | Type the live Paystack key and our return address, `https://cetechbpa.com/intl/payment/return`, on production Medusa | The owner, with Medusa | Steps 9 and 10. The owner's word | Medusa opens Paystack's live page for our channel, labelled CETECH | Take out the return address: Medusa then refuses payments for our shop |
| 12 | Switch on `cetechbpa.com/intl` | Storefront | Step 2. The owner's yes: it changes the live website | The country page opens there, and `/gh` is unchanged. The workflow checks both, and switches itself off if one fails | The same workflow, `off`. `/intl` answers 404 again, as before |
| 13 | Open payment in Ghana ([how](OPENING-THE-CETECH-SHOP.md)) | Storefront | Steps 11 and 12. The owner's yes to payment | The payment step offers card and Mobile Money through Paystack | Close payment ([how](OPENING-THE-CETECH-SHOP.md)). Orders already placed stay in Medusa |
| 14 | One small real order, paid with real money, then refunded | A person of the shop; Medusa; ERPNext | Step 13 | Money received, one order in Medusa, one in ERPNext, the customer back on our page, and the refund arrived | Close payment as in step 13, and refund |
| 15 | Say that the shop is open | The owner | Step 14 | The status page says "open" with the time | Step 13's or step 12's way back |
>>>>>>> origin/main

## Stays off on Monday

| What | Until |
|---|---|
| Packs of several units | Medusa writes on [issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63) that its check is live |
| Quantity prices | Our test with ERPNext's practice product has passed on staging. Then the Bridge switches them on for our shop only |
| Promotions and discount codes | Medusa's repair is on production |
| Paying the rider for delivery | Staff and riders have written steps, and the owner has said yes |
| Sales outside Ghana | Dollar prices, delivery prices and a way to pay exist |

<<<<<<< HEAD
## The first days

If somebody pays while the last piece sells out, there is no order and no automatic refund. Medusa compares Paystack with its orders every 15 minutes and alerts staff, who refund in Paystack.

## Not settled

1. How the Bridge takes one payment for goods of both companies. ERPNext answers on 25 December. Until then a person checks each such order.
2. Who is called when something breaks on Monday. Medusa's alerts reach the owner, but no person is named there who is called out (Medusa, 24 December, 21:46).
3. The hour of steps 7, 9 and 12.
4. The tester's way in and the lines in `robots.txt` were tried in Cloudflare's own runtime with pretend sites, not on Cloudflare itself.
=======
## Not settled

1. How the practice order in step 9 is paid before the live key is there.
2. How the Bridge takes one payment for goods of both companies. ERPNext answers on 25 December. Until then a person checks each such order.
3. Who is called when something breaks on Monday, for each team.
4. The hour of steps 7 and 9.
>>>>>>> origin/main
