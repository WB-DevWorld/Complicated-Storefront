# The opening day, step by step

**The owner decided on 27 December 2026, 17:27: the new CETECH shop at `cetechbpa.com/intl` opens in January 2028,** together with the launch of the whole platform. No day in January is named. The order of the steps stays; the days and hours below are from the older plan and will be set again. Read "Monday" as the opening day and "Sunday" as the day before it. This says nothing about Matlao's day.

**Before that,** by the ERPNext team's note of 26 December, 15:24 ([Medusa issue 95](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)), the owner decided that neither shop opens on Monday 28 December; both were to open together with ERPNext's live system.

One order of steps for the CETECH shop, across all teams, from the choice of a server to the first real order refunded. Written on 24 December 2026, 21:40 Ghana time, from the teams' own notes. Medusa corrected its steps at 21:46 and ERPNext at 21:56. At 21:55 the steps for testers, for closing payment and for the load test came in; their tools are in [PR 158](https://github.com/WB-DevWorld/Complicated-Storefront/pull/158), merged at 23:36. Changed on 25 December, 00:20: the first real order now comes before `/intl` opens for everybody, so no visitor can pay in a shop where nobody has paid real money yet. How far each step is stands in [the status](../status/LAUNCH-STATUS.md), and what we still wait for in [its list for each team](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md#what-we-need-from-each-team).

**A day or an hour is written here only where a team gave one.** "Proposed" means that the owner or another team hasn't confirmed it. Matlao opens the same day, with its own steps in [CETECH_Medusa issue 52](https://github.com/WB-DevWorld/CETECH_Medusa/issues/52). Nothing here changes them.

**Before step 12:** no order on production Medusa except the agreed practice order, and no promotions there.

## Before the opening day

| # | Step | Who | What must be true before | How to see that it worked | How to go back |
|---|---|---|---|---|---|
| 1 | Choose the production server for our shop. By Saturday 26 December, by our estimate | The owner | | The choice is in the status page | Choose another; nothing runs there yet |
| 2 | Set up the shop there, closed to the public. We estimate 2 to 4 hours | Storefront; the owner types the secret values, the tester's key among them | Step 1. DNS name `intl.cetechbpa.com` | `/healthz` answers 200 with the release we meant, and the product pages open there. `cetechbpa.com/intl` still answers 404 | Stop the service. No customer sees it ([runbook](../runbooks/HOSTING.md#production)) |
| 3 | Confirm the Ghana delivery prices. **Done: the owner said yes on 25 December, 18:36** (the same as Matlao) | The owner, asked by the [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285) | | The five choices show the confirmed prices in the closed shop | Medusa sets the earlier prices again; our code doesn't change |
| 3b | Approve the words of the contact, delivery and privacy pages; then they go into the shop's record. Before step 11 | The owner; Storefront | | The pages open in the closed shop. Without them "Checks before opening" fails | The record without them, with a release |
| 3c | Check the notice about the earlier shop (`earlierShop` in the shop's record) before customers can sign in on the live shop. It says "sign in there with your old password", and by then AccessLobby may be the sign-in there. Do its two links still open, and does a customer find orders there? | Storefront | It is known how customers sign in at `/gh` | Both links open and the words are true | The record without the notice, with a release |
| 4 | Medusa's own production update: the promotion repair and a restart setting | Medusa | The owner's yes | Its health address and its checks, written on [issue 78](https://github.com/WB-DevWorld/CETECH_Medusa/issues/78) | Medusa deploys the earlier version, one server at a time. No database change is in it |
| 5 | Add CETECH Ghana to our channel on production | Medusa | Passed on staging; the owner's yes | A basket in the closed shop shows one company's delivery choices, not both | The same command with `ACTION=remove`. Baskets that already hold its goods must be filled again |
| 6 | Real costs filled in, then the count is booked as stock. A PIM Reviewer marks each product as reviewed, and a PIM Manager approves it and then its listing; whoever sent it can't do that. **Then the PIM Manager presses "Make it ready for the shops" on each product's page: approval alone sends nothing** ([ERPNext's runbook](https://github.com/WB-DevWorld/CETECH-ERPNext/pull/179), 25 December). Friday and Saturday (proposed) | The owner and the shop's staff | | ERPNext names the products that are ready on [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116) | A product that isn't ready comes later. No other step waits for it |
| 7 | ERPNext's last production update. Sunday 27 December, in the morning, about 20 minutes (proposed; the owner hasn't confirmed the day) | ERPNext, PIM and Bridge | Staging and a rehearsal passed. Its work closes on Friday, 20:00 | Its team writes "finished" with its checks | Its backup and the earlier version, by its own runbook. If the newest version fails Saturday's rehearsal, an earlier tested one goes in |
| 8 | Products, prices, stock and tax lines go to production Medusa, and are checked and published. Sunday, after step 7 and not earlier. They arrive as drafts | ERPNext and the Bridge, then Medusa | Steps 5, 6 and 7. The channel lines are set, so that each product shows only in the shop it is meant for | In the closed shop: the right products, price, seller and stock, and none of the eight that stay on Matlao only | Medusa sets a product to draft, and the Bridge leaves it so; or a person ticks "Not Sold Online" in the PIM. "Discontinued" doesn't take it off sale |
| 9 | Load test on the closed shop: 10, 25, then 50 people reading | Storefront, by hand | Steps 2 and 8. Sunday 27 December, 15:00 suits Medusa; otherwise one hour after it writes that the products are published. Not while Matlao's practice order runs. The owner's yes | Fewer than 1 in 100 requests fail, and no page takes longer than 5 seconds. We write on Medusa's issue 52 half an hour before and when done | It stops by itself at those limits. If it fails: a larger server |
| 10 | Our final return address, `https://cetechbpa.com/intl/payment/return`, on production Medusa | The owner types it; Medusa deploys its three servers | Step 4 | A payment from our channel starts instead of being refused | Empty it and deploy |
| 11 | Open `cetechbpa.com/intl` **for testers only,** and release the shop's record with payment open | Storefront | Steps 2, 3b, 8 and 10. The owner's yes twice: our small Worker goes in front of the live website, and payment opens | A browser with the tester's key sees the shop there. Everybody else still gets 404, and `/gh` is unchanged. Then "Checks before opening", `ready`, passes: every product has a price, seller, picture and delivery choice, and the pages are there | The same workflow, `off`; payment: "Close or open payment", `close` |

**Go or no-go, Sunday evening (our proposal):** the owner decides, from this page. A part that isn't proven stays switched off.

## The opening day

| # | Step | Who | What must be true before | How to see that it worked | How to go back |
|---|---|---|---|---|---|
| 12 | One practice order in our shop, with goods of **one** company only, in the morning (proposed), paid with **Paystack's test card**: production Medusa still has the test key then. No real money | Storefront, with a tester who pays, in one browser from start to end; Medusa | Steps 7, 8 and 11. ERPNext wrote that it is ready for the order | The tester comes back to our page, and one paid order is in Medusa, with the right seller, tax, delivery and total | Cancel the order in Medusa: that refunds it and frees the stock |
| 13 | A person reads that order into ERPNext. Then it is refunded, and a person makes the credit note. When all is right, reading by the hour goes on | ERPNext and Medusa | Step 12 | One draft order for the right company, with the same total. Then the refund in Medusa and in the books | Reading goes off again. Orders wait in Medusa and aren't lost, but a person makes the drafts of those placed meanwhile |
| 14 | Close payment in our shop. Then the live Paystack key and its live message address (webhook) on production Medusa. **One step for both shops:** they share one key | Storefront closes; the owner types, with Medusa | Steps 12 and 13, **and Matlao's practice order too**: afterwards no test card works in either shop. The owner's word | Our payment step says that payment is closed. Medusa's readiness check passes | For our shop alone: payment stays closed, or our return address is emptied. Payments already started still become orders. The test key back would stop both shops |
| 15 | Open payment in Ghana, for real money, **still for testers only.** It takes minutes and no release. Then run "Checks before opening", `ready`, once more: it fails while payment is closed, so it can't run earlier | Storefront | Step 14. The owner's yes | The payment step offers card and Mobile Money through Paystack, and every check passes. Everybody without the tester's key still gets 404 | "Close or open payment", `close`. Orders already placed stay in Medusa |
| 16 | One small real order at `cetechbpa.com/intl`, paid with real money, then refunded | A person of the shop, with the tester's key; Medusa; ERPNext | Step 15 | Money received, one order in Medusa, one in ERPNext, the customer back on our page, and Paystack has accepted the refund. The money can reach the card or phone later | Close payment, and refund |
| 17 | Open `cetechbpa.com/intl` for everybody. The same switch adds the shop's lines for search engines, its sitemap among them, to `cetechbpa.com/robots.txt` as it goes out; the website's own file isn't edited | Storefront | Step 16. The owner's yes, to both: `/intl`, and those lines | The country page opens for anybody, `/gh` is unchanged, and `robots.txt` holds the shop's lines. The workflow switches itself off if one of its checks fails | The same workflow, `off`. `/intl` answers 404 again, and the lines are gone |
| 18 | Say that the shop is open | The owner | Step 17 | The status page says "open" with the time. After it, somebody submits `https://cetechbpa.com/intl/sitemap.xml` in Google Search Console and Bing | Close payment, or switch `/intl` off |

## Stays off on the opening day

| What | Until |
|---|---|
| Packs of several units | Medusa writes on [issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63) that its check is live |
| Quantity prices | Our test with ERPNext's practice product has passed on staging. Then the Bridge switches them on for our shop only |
| Promotions and discount codes | Medusa's repair is on production |
| Paying the rider for delivery | Staff and riders have written steps, and the owner has said yes |
| Sales outside Ghana | Dollar prices, delivery prices and a way to pay exist |

## The first days

If somebody pays while the last piece sells out, there is no order and no automatic refund. Medusa compares Paystack with its orders every 15 minutes and alerts staff, who refund in Paystack.

A card that is refused first and works on the second try gives one paid order, also when the customer came back to the shop in between (Medusa's CM-061, on its staging and production since 26 December, as its team wrote on issue 98; our `tests/real/trouble.test.ts`). A person should try it once on staging: Paystack's declined test card first, then the good one on the same page.

## Not settled

1. How the Bridge takes one payment for goods of both companies. On ERPNext's practice system, on 26 December, a basket of two companies became two orders in the right books, and the payment then waited for a person at each of them ("Needs a Person", [Bridge issue 143](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/143)). Staff should expect that. Not tried on staging.
2. Who is called when something breaks on Monday. Medusa's alerts reach the owner, but no person is named who is called out, there or at ERPNext (24 December, 21:46 and 21:56).
3. The hour of steps 7, 9 and 12.
4. The tester's way in and the lines in `robots.txt` were tried in Cloudflare's own runtime with pretend sites, not on Cloudflare itself.
5. The way through Dokploy to close payment has not been tried yet. The workflow was, on staging on 25 December: closed after 70 seconds, open again after 130, most of it waiting for a GitHub machine.

**To stop payment on the day, quickest first:** in Dokploy, type `PAYMENTS_CLOSED` = `yes` in the shop's Environment tab and press Deploy. The workflow "Close or open payment" does the same, but can wait a quarter of an hour in GitHub's queue ([runbook](../runbooks/HOSTING.md#close-payment)).
