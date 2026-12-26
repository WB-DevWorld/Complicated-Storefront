# Is the whole ecosystem ready? One list for every repository

**Checked 25 December 2026, 22:46 to 22:52 Ghana time (UTC).** Read in the code, tests and newest status pages of 14 other repositories, and in our own documents for this one. We ran no other team's tests and saw no production server, so what is said about production comes from each team's own page. What changes from hour to hour is in [the status](LAUNCH-STATUS.md).

**The answer today: not ready.** The software for a first, simple opening on Monday 28 December is mostly built. What is missing is goods to sell, a server for our shop, the last updates, and one order proven from end to end on production.

**The words.** Not started; In progress; Implemented (code and tests exist); Integrated (works together with the next system on staging); Testing; Passed; Blocked; Deferred (after the opening, on purpose). "Launch-ready" is only what says Passed. A part that is built and switched off counts as Implemented.

## P0: what stops Monday

| # | What | Owner and repository | Built | Joined | Tested | Status | Waits for, or risk | Next step | Proof |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Goods to sell: counted, costed, approved | The owner and the shop's staff; [CETECH-ERPNext](https://github.com/WB-DevWorld/CETECH-ERPNext), [cetech_pim](https://github.com/WB-DevWorld/cetech_pim) | Yes | Staging | Yes, by its team | **Blocked** | Real costs, then the count is booked; a second person approves each product; then "Make it ready for the shops" | Fill in the costs; name the approver | [Issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116), its status page |
| 2 | Our shop on production | The owner, then hosting; this repository | Yes | No server | On staging | **Blocked** | The choice of a server, by Saturday 26 December | Choose; then 2 to 4 hours of set-up | [The opening day](../plan/OPENING-DAY.md), steps 1 and 2 |
| 3 | ERPNext, PIM and Bridge: the opening version | ERPNext team | Yes | Rehearsed on a copy of production | 2,604 tests, none failed | **Blocked** | It has not run on staging: its team can't get in to the shared staging server | The owner clears the way in; staging; then production on Sunday | Its status page |
| 4 | Medusa's production update | The owner, then [CETECH_Medusa](https://github.com/WB-DevWorld/CETECH_Medusa) | Yes | Staging | Yes | **Blocked** | One setting that only the owner can type | The setting, then the update | Its status page |
| 5 | Products, prices and stock on production Medusa | Bridge team, then Medusa | Yes | Staging | On staging | **Blocked** | Rows 1, 3 and 4. Production Medusa has no published product | Send on Sunday, check, publish | [The opening day](../plan/OPENING-DAY.md), step 8 |
| 6 | One order from the shop to the books | Medusa, Bridge, storefront | Yes | One Paystack test order went through on staging, on 24 December, from Matlao's shop, with an earlier Bridge | ERPNext's team also tried whole orders on a throwaway site with the opening version and a real Medusa: right, but an order sent in parts must have one invoice until a repair is out. None from our shop is in ERPNext staging. None on production | **Testing** | A person to pay with a test card; row 3 | One order in each shop on staging, then on production | [Issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116) |
| 7 | Real payment, and a refund | The owner, Medusa | Yes | Test key only | Never with real money | **Blocked** | Both practice orders, then the live key | Steps 14 to 16 of the opening day | [The opening day](../plan/OPENING-DAY.md) |
| 8 | Mobile Money by hand: staff confirm or refuse | Medusa, Matlao | Yes | Staging | The customer's half only | **Testing** | A member of staff signs in to staging Medusa. If it isn't tested, Matlao opens without it. Our shop takes Mobile Money through Paystack; paying by hand is merged ([247](https://github.com/WB-DevWorld/Complicated-Storefront/pull/247)) and off in every shop, tested with Medusa's real code and staff confirming and refusing, not on staging. Before it is switched on, the owner says whose account takes the money and from when delivery days count, and the privacy page must mention the screenshot | Confirm one test order, refuse another | Its status page |
| 9 | Checkout of our shop, newest version | This repository | Yes | On staging since 26 December, 00:48 (`e0ed6d3`) | Types and 458 unit tests pass. On one computer, with Medusa's staging code and a pretend Paystack, 31 tests of whole journeys pass; 1 was skipped, paying the rider (25 December, 23:23). They found two faults: a product added twice after a lost answer, and a page that could say that there is no order when there is one | **Testing** | The two repairs are merged ([248](https://github.com/WB-DevWorld/Complicated-Storefront/pull/248)) and not on staging yet | Walked on staging on 26 December, 00:52, as an emulated phone, up to Paystack's address: right. We could open with `e0ed6d3`. Next: the release with the repairs, and one finished test payment | [The status](LAUNCH-STATUS.md) |
| 10 | People for the first day: who packs, answers, refunds, and is called when something breaks | The owner | | | | **Not started** | Named people | Name one person for each | [The opening day](../plan/OPENING-DAY.md), "Not settled" |
| 11 | A message to the customer after an order | This repository; Medusa | Yes, off | No | With pretend mail | **Implemented** | Neither back end sends one. A sender address and the owner's yes | Switch ours on in the closed shop | [Order emails](../architecture/ORDER-EMAILS.md) |
| 12 | Paid bookings on Matlao stay closed | [ContentDomains](https://github.com/WB-DevWorld/ContentDomains) | Yes: closed as long as its own Paystack key is left empty, or staff pause bookings in Admin | Production is older than the repair | On staging, signed out only | **Testing** | Bookings follow the same payment switch as the shop. Production's version can sell one time twice | A check on matlao.com, right after payment opens. The pause of bookings, before the payment mode changes, is in Matlao's opening steps since 26 December, 00:01; not done yet ([issue 240](https://github.com/WB-DevWorld/Complicated-Storefront/issues/240)) | its `BILLING-MEDUSA.md`; its page, 25 Dec, 02:01 |
| 13 | The last piece isn't sold twice | Bridge, shop staff | Partly | | No | **In progress** | The till doesn't count web orders that are still drafts: its team tried it, and the Delivery Note is then refused ([issue 190](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/190)). A buffer of two pieces protects the shops. If two people pay for the last piece online, one must be refunded by hand | Staff submit the order in ERPNext first; the Delivery Note there then makes the packing known to Medusa, and nobody packs in Medusa as well ([issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285)). This works only once ERPNext reads the shops' orders, which is off until the practice order has passed. **No customer should pay before it is on.** All three teams agree; Medusa puts it before the owner as a condition for opening. Name who looks through the drafts ([asked](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/190)); the check in the Bridge comes later | `PRODUCTION_UPDATE_2026-12.md`, part E |
| 14 | Alarm from outside, and a restore that was really tried | Each team | Medusa: yes, checked from outside every 5 minutes since 25 December, 22:52 (its page). AccessLobby: yes. Ours: built, off. ERPNext: not yet. Matlao: built, on neither site yet ([PR 318](https://github.com/WB-DevWorld/ContentDomains/pull/318)) | | Medusa's and AccessLobby's restores passed; ERPNext's from the real store of copies has not run | **In progress** | We found nobody outside who watches ERPNext or matlao.com today. Matlao has not practised a rebuild of the real site | The [Monitoring-Stack](https://github.com/WB-DevWorld/Monitoring-Stack) already checks addresses from outside and sends email: add each shop's health address to its setting `PROBE_URLS`. ERPNext's outside check and first restore have no date: both wait for the owner. Then the first restore test | Its README; each team's page on recovery |

One rare fault stays open: if Medusa is stopped at one exact moment, an unpaid second order can stay behind ([issue 93](https://github.com/WB-DevWorld/CETECH_Medusa/issues/93)).

**Never tried by our own team:** a payment at the real Paystack, our order in ERPNext, a refund, stock from the PIM to the shop, packing and sending, real phones, a screen reader.

## P1: needed to run the business

| # | What | Home | Status | What exists | What is missing | Next step |
|---|---|---|---|---|---|---|
| 15 | Shop till: cash, card, Mobile Money, scanning, returns, cashiers | CETECH-ERPNext | **Testing** | ERPNext's own till, set up by script. **Its team's written walk passed on a practice system** with the opening version and a real Medusa, 25 December: scan, cash with change, Mobile Money, a sale paid in two ways, a return, closing the till, goods moved to a second shop, one shelf counted ([issue 190](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/190)) | A sale on production: none since the update of 24 December. First an old shift must be closed and a new one opened. Card and Mobile Money are only written down: no machine is joined | The owner is asked by that team to have the shift closed and one sale made |
| 16 | Several shops and stock between them | CETECH-ERPNext | **In progress** | Companies and their tills in scripts | Seven businesses change over on 1 January | Its own plan |
| 17 | The separate till app | [cetech-pwa-pos](https://github.com/WB-DevWorld/cetech-pwa-pos) | **Deferred** | Much more than its README says: till, shifts, returns, receipts. Untouched since 20 September | It speaks to the old WooCommerce shop, not to ERPNext. In use it would be a second till outside the shared stock | Don't use it. The owner decides later: keep or close |
| 18 | Online shop: products, search, basket, checkout, accounts, order page | This repository | **Integrated** | On staging, seven shops. The way from a product to the payment step was walked there on phone and computer size on 25 December (`75f3502`); nothing was paid | Rows 2, 6 and 9; quantity prices with a real product; load; screen readers | Release and walk |
| 19 | Quantity prices | Bridge, Medusa, this repository | **Implemented** | Tested on one machine against Medusa's code | A real product with price steps on staging | After row 3. The shop can open without |
| 20 | Trade customers and trade prices | Bridge, Medusa, this repository | **Implemented** | Request form, groups and prices, all off | Medusa's `main` doesn't let the Bridge use customer groups yet; no group prices | Own thread: "Build wholesale and business buying" |
| 21 | Quotations, purchase orders, credit, invoices online | CETECH-ERPNext first | **Not started** | ERPNext's standard screens for staff | Credit limits, an online quote | The same thread |
| 22 | Delivery choices and prices in Ghana | Medusa, this repository | **Integrated** | Five choices, Monday to Saturday, closed days; seen on staging 25 December | The list of holidays from Medusa; no system checks the hour, so staff do | Before 31 December |
| 23 | Riders, tracking, proof of delivery | [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine) | **In progress** | Works for WooCommerce only. Prices by request are built, running nowhere | Nothing joins it to Medusa | After the opening |
| 24 | Sent, delivered, cancelled: back to the customer | Bridge, Medusa | **Implemented** | The Bridge's half, off | Medusa's half is not on its `main` | After the opening |
| 25 | Returns, refunds, support requests | This repository, Medusa, ERPNext | **In progress** | The words (14 days) and contact page. Refund in Medusa, credit note by hand | A return request, and one refund tried | Own thread: "Build customer support and returns" |
| 26 | A brand sets up its own shop | This repository | **Implemented** | Brands, staff rights, domains, menus, designs in the dashboard; tested on one computer with a real Medusa | The dashboard runs nowhere yet; a new shop's payments need Medusa's change ([issue 86](https://github.com/WB-DevWorld/CETECH_Medusa/issues/86)) | Dashboard on staging, then one whole set-up by a stranger |
| 27 | Shops kept apart: orders, customers, staff | This repository, Medusa | **Implemented** | Tests with two brands, passed again on 25 December on one computer | Never tried with two real shops on a server. Staging can't prove it: its seven shops share one key and one catalogue | Own thread: "Test every shopping journey end to end" |
| 28 | One sign-in | [AccessLobby](https://github.com/WB-DevWorld/AccessLobby) | **Integrated** | Works on Matlao, and on our staging with an order | A real sign-in in our production shop. Guests can order without | After row 2 |
| 29 | Services and bookings | ContentDomains | **Testing** | Length, payment, refunds. Opening hours and several clients at once are on staging only, not tried there signed in. Reminders are in review ([PR 330](https://github.com/WB-DevWorld/ContentDomains/pull/330)) | Hours for each member of staff, moving a booking, SMS or email. Our own shops can't sell a booking; they could link to a seller's booking page | Row 12 first. **Work of its own there** after the opening |
| 30 | Being found: titles, site map, structured data | This repository; ContentDomains | **Integrated** | Ours on staging. Matlao's is built and hidden from search engines | Our shop's public address; the owner's word for Matlao | With step 17 of the opening day |

## P2: growth, after the opening

| # | What | Status | What exists | Next step |
|---|---|---|---|---|
| 31 | Memberships that a shop sells | **Not started** | Nothing in any repository. "Membership" there means staff access or Matlao's own plans | One design with loyalty: both need the same record of what a customer has earned or bought |
| 32 | Loyalty points | **Not started** | Decided earlier: ERPNext keeps them | Own thread: "Build referrals, affiliates and loyalty" |
| 33 | Referrals | **In progress** | Links and counts in ContentDomains, without rewards | The same thread. Matlao's team reports two decisions of the owner of 13 December: no reward for inviting during Matlao's pilot, and no commission on its shop's sales until that shop takes real payments |
| 34 | Affiliates, challenges and badges | **Not started** | Nothing | The same thread |
| 35 | Counting visits through to orders | **Implemented** | Built here, off | Privacy page, then switch on. Without it no conversion rate can be stated, neither today's nor the 80% that the owner aims for |
| 36 | Reviews, newsletter, articles | **Implemented** | Built here, off | The dashboard online |
| 37 | Shared pictures and files | [DonLoft](https://github.com/WB-DevWorld/DonLoft): **Testing** | Staging only; no shop uses it | Not needed for Monday |

Not needed to open: [POII](https://github.com/WB-DevWorld/POII) (shared record of decisions), [Tool-Tracker](https://github.com/WB-DevWorld/Tool-Tracker), [cetech-open-places](https://github.com/WB-DevWorld/cetech-open-places) (list of places), [Monitoring-Stack](https://github.com/WB-DevWorld/Monitoring-Stack). The last one doesn't name Matlao, Medusa or ERPNext in its settings.

## The way to Monday

Each line needs the one before it, except where it says "beside".

1. **Saturday 26 December.** The owner: our server; the way in to the shared staging server; Medusa's one setting. Beside it: the costs of the first goods, and who approves them.
2. **Saturday.** ERPNext's opening version runs on staging, and one order from each shop reaches its books there. Beside it: Medusa's production update, and our shop set up on production, closed.
3. **Sunday 27 December, morning.** ERPNext's production update, stock booked, products sent and published. Load test at 15:00.
4. **Sunday evening.** Go or no-go, by the owner. **If row 1 or 2 is still blocked then, the CETECH shop can't open on Monday.** Matlao doesn't need row 2.
5. **Monday 28 December.** Practice order, ERPNext's reading of orders switched on, live key, one real order and its refund, then the doors open.

What opens on Monday is a simple shop: single pieces, card and Mobile Money through Paystack, delivery in Ghana, guests or signed-in customers. Everything in P2, and rows 16, 17, 19 to 21, 23, 24, 26 and 29, stays off that day.

## Where a page says more, or less, than the code

- The Bridge's list of jobs says "Done" for parts that are built and switched off.
- Medusa's page says "Built" for its check of packs, its access for trade prices and its messages about sent orders. They are on its status branch, not on `main`.
- ERPNext's `candidate.json` names versions older than the opening version. Compare the image's fingerprint before any deploy.
- The README of the till app says "foundation only"; a working till is in it.

## Keeping this list true

The status thread corrects a row when its proof changes, at least once a day until the opening. Other teams: a wrong row is a fault. Write it on [our issues](https://github.com/WB-DevWorld/Complicated-Storefront/issues). Corrected so far: rows 12, 14, 29 and 33 by Matlao's team, 25 December, 22:57; rows 13 and 15 by ERPNext's team, 23:46.
