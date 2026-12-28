# Opening the CETECH shop

**The shop opens in January 2028** (the owner, 27 December 2026; no day is named). This page is about our own switches. Who does what on the day, across all teams, is in [the opening day](OPENING-DAY.md).

The shop's record is [`config/cetech.json`](../../config/cetech.json). Nothing about CETECH is in the code. As it stands, it shows products everywhere and lets nobody pay. `tests/real/live-record.test.ts` runs it as it is on Medusa's real code, and then places an order with payment opened.

**Paying the rider is off** (`delivery.ways` holds only `"order"`) until staff and riders have their written steps. Staging has it on. The contact, delivery and privacy pages, with their links, come once the owner has approved the words.

## Before Ghana can pay

| Step | How to see that it is done |
|---|---|
| Medusa sends CETECH's customers back to `https://cetechbpa.com/intl/payment/return` | A test payment on the CETECH channel returns there. Medusa's code can do this since 24 December; its server needs `PAYSTACK_CETECH_CALLBACK_URL`, and refuses CETECH's payments until it has it. **Until a test payment returns here, `payments` stays empty** |
| `cetechbpa.com/intl` reaches this app, with the path kept and the private header added | The country page shows, and `/gh` is unchanged |
| The server has `MEDUSA_URL`, `CETECH_MEDUSA_KEY`, `CETECH_EDGE_KEY` and `SESSION_SECRET` | `/healthz` answers 200 and products show |
| The owner says go after one real order and its refund | Written in the status file |

How to release, switch the path on and go back: [the hosting runbook](../runbooks/HOSTING.md).

## The steps, each with its own yes

The live record changes with `deploy/opening.mjs`. It copies what staging tried, so nothing is typed again. Each step is a pull request, checks and a release. A step that was merged but not released changes nothing.

| Step | Command | True before it |
|---|---|---|
| Menu, home page, contact page | `node deploy/opening.mjs front` | The owner approved the words |
| Delivery and privacy pages | In the record's `content` | The owner approved the words. Staging's privacy page speaks of a test shop and is never copied |
| Sign-in | `node deploy/opening.mjs sign-in` | The owner's yes. No server value is needed |
| Orders and saved addresses | `node deploy/opening.mjs account` | `CETECH_CUSTOMER_KEY` is on the server and Medusa production has its public half ([how](../architecture/SIGN-IN.md#switching-it-on-for-a-shop)). Without the value the release refuses to start |
| Payment for Ghana | `node deploy/opening.mjs payment` | Medusa's return address and the server's values from the first table, and the owner's own yes to payment |
| The shop at its real address, for testers only | Workflow "Switch the shop's path on or off", `testers` | The shop passes on its own server, and the owner's yes. Then practice orders can be paid with a test card. Close payment before `on` if the test card still works |
| `cetechbpa.com/intl` for everybody, and the shop's lines in `cetechbpa.com/robots.txt` | The same workflow, `on`. It does both, and `off` takes both back | The shop passes on its own server, and the owner's yes |

**Right after `on`:** start the workflow ["Alarm"](../runbooks/HOSTING.md#the-alarm) for production, and see that [Cloudflare's rules against robots](../runbooks/HOSTING.md#at-cloudflare) are entered, if the owner has said yes to them.

After payment is released, start the workflow **"Checks before opening"**, `ready`. It reads every product, and fails on an empty shop, a missing price, seller, picture or delivery choice, a missing returns, contact, privacy or delivery page, a test notice, and no way to pay. It places no order, so the real order and its refund are still needed. Because it needs payment to be on, it runs between that release and `/intl`.

**To stop payment at once:** in Dokploy, type `PAYMENTS_CLOSED` = `yes` in the shop's Environment tab and press Deploy. [Other ways, and how to open it again](../runbooks/HOSTING.md#close-payment). Emptying the record is not a quick way: the record is part of the image, so it needs a whole release. Orders already placed are in Medusa and are not touched.

## Another country

It needs its own Medusa region, prices and a delivery choice. Goods leave from the country in `medusa.shipsFrom`. In any other country a customer can order only a product whose PIM answer to "Can it be sent abroad?" is yes. No answer counts as no. Then add it to `abroad` and `checkoutCountries`, and to `seo.indexedCountries` when its version is ready for search. A country without a region shows the prices of `priceCountry`, once Medusa has that region, and can't pay. All steps, and what the owner decides first: [selling in dollars outside Ghana](../architecture/SELLING-ABROAD.md#opening-one-country).

## Good to know

An unfinished paid basket is completed by Medusa's own Paystack message or by the customer pressing "Check again"; this app has no timer of its own.

The French words were written by a machine. A French speaker must read them before a French-speaking country can pay.
