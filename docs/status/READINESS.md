# Is the whole ecosystem ready? One list for every repository

**Checked 25 December 2026, 22:46 to 22:52 Ghana time (UTC).** Read in the code, tests and newest status pages of 14 other repositories, and in our own documents for this one. We ran no other team's tests and saw no production server, so what is said about production comes from each team's own page. What changes from hour to hour is in [the status](LAUNCH-STATUS.md).

**The answer today: not ready.** [The shortest safe way to the first sale](#the-shortest-safe-way-to-the-first-sale) is sorted below. The software for a first, simple opening is mostly built. What is missing is goods to sell, a server for our shop, the last updates, and one order proven from end to end on production.

**The opening is not on Monday 28 December any more,** by the ERPNext team's note of 26 December, 15:24 ([Medusa issue 95](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)): the owner decided that both shops open together with ERPNext's live system. The new date is not set. Where this list says "Monday", read "the opening day".

**The words.** Not started; In progress; Implemented (code and tests exist); Integrated (works together with the next system on staging); Testing; Passed; Blocked; Deferred (after the opening, on purpose). "Launch-ready" is only what says Passed. A part that is built and switched off counts as Implemented.

## The shortest safe way to the first sale

**Sorted on 26 December 2026, 18:41,** because the owner asked that day (18:36) that selling comes first and nothing optional holds it up. This part is about the CETECH shop only. The ERPNext, PIM and Bridge team does the same for its systems and for the existing WooCommerce shop at `cetechbpa.com/gh`. Read in our code, on our staging and in the other teams' newest pages.

**The verdict: NOT READY.** The software is no longer what holds the shop up. It becomes "ready for a controlled soft launch" when the ten lines under "must" are done. Nobody has yet paid in our shop, on staging or anywhere else.

**Must work before the first customer pays**

| # | What | Who | State | Proof, or what was never tried |
|---|---|---|---|---|
| M1 | One order in our shop on staging, paid to the end with Paystack's test card, arriving in ERPNext's staging for the right company and with the same total; then its refund and credit note | A person who pays; then "Assess and plan the CETECH storefront", Medusa and ERPNext | **Can be done now** | Proven up to Paystack's page. Never tried by us: the payment, the way back, the order in ERPNext, the refund |
| M2 | The right seller on each product | ERPNext and Medusa | **Settled for the start,** 26 December, 19:03 | Six products on staging show "Sold by Consolidated Businesses". That is right: ERPNext sends that seller and books the order there ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116)), and its earlier list had named the owner of the goods. Medusa holds one seller for each product, the same in every shop. So a product that Matlao sells too stays with Consolidated Businesses |
| M3 | Goods: real cost, counted stock, checked by a second person. **A few products are enough to begin** | The owner and the shop's staff | Not done | ERPNext's page: on production no launch product is approved and no stock is booked |
| M4 | ERPNext, PIM and Bridge on production, reading the shops' orders | ERPNext team; the owner sets the day | On staging, not on production | 3,443 tests passed, by that team |
| M5 | A production server for our shop | The owner, then "Put the CETECH shop online" | Not chosen | Our releases, going back and closing payment were all done on staging. Never on production |
| M6 | The contact, delivery and privacy pages | The owner approves the words | Drafts since 24 December | Our live record holds only the returns page, and our check before opening refuses a shop without the other three |
| M7 | Products, prices, stock and tax at production Medusa, then our check of every product | Bridge, Medusa, then us | After M3 and M4 | The check is built and reads price, seller, picture and delivery for each product |
| M8 | Named people: who packs, who answers customers, who refunds, who is called when something breaks | The owner | No names | Assumed until now that the shop's staff can do it |
| M9 | One member of staff takes the order of M1 through [the written steps](https://github.com/WB-DevWorld/Complicated-Storefront/blob/main/docs/runbooks/SENDING-ORDERS.md): check, pack, send, mark | The owner names them; "Guide staff through every step" helps | Not tried | The steps are written; no member of staff has used them |
| M10 | On production: a practice order with the test key, then the live key, one small real order and its refund | The owner, Medusa, ERPNext, us | Last | [The opening day](../plan/OPENING-DAY.md), steps 12 to 16. Nobody has moved real money |

**Should work, but a first sale does not stop on it**

| What | Without it |
|---|---|
| Customer sign-in on production. Works on staging. The owner asked for it at the opening, so it stays in the plan | Customers order as guests |
| Quantity prices. Tested on one machine only. Asked for by the owner too | Single prices |
| An email after an order. Built, off | The order page shows the number, and staff call or write to each customer |
| An alarm from outside. Built, off | Somebody opens the shop and looks at the orders several times a day |
| A walk on a real phone, and a load test | A quiet start with few visitors, not advertised |

**After the first sales:** trade prices and quotations, support and return forms, referrals and loyalty, memberships, more designs, other brands and domains, customers' requests for missing products, riders and tracking, hours and closed days set per shop in ERPNext, reviews, newsletter, articles, counting visits, sales outside Ghana. All of it is built or planned, and off.

**Done by hand at the start, and by whom.** No names are given yet (M8).

| Step | By hand | Automatic later |
|---|---|---|
| Telling the customer that the order is received, sent or ready | The person who answers customers | Our order email; messages from Medusa |
| Submitting the draft order and the Delivery Note in ERPNext before packing | The person who packs | Stays with staff |
| Giving the parcel to a rider or a bus, and marking it sent and delivered in Medusa | The person who packs | The Delivery Engine |
| Refund in Medusa, credit note in ERPNext | The person who refunds, and the bookkeeper | Not planned |
| A payment without an order (the last piece bought twice): give the money back in Paystack | The person who refunds, after Medusa's alert | Not planned |

**The order of the work.** M1, M3, M5, M6 and M8 can all start now, beside each other. M9 follows M1. M7 follows M3 and M4. M10 is last. By our estimate M5 takes one to two hours of the owner's time and two to four of ours; the others' times depend on people, so there is no date here.

## P0: what stops Monday

| # | What | Owner and repository | Built | Joined | Tested | Status | Waits for, or risk | Next step | Proof |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Goods to sell: counted, costed, approved | The owner and the shop's staff; [CETECH-ERPNext](https://github.com/WB-DevWorld/CETECH-ERPNext), [cetech_pim](https://github.com/WB-DevWorld/cetech_pim) | Yes | Staging | Yes, by its team | **Blocked** | Real costs, then the count is booked; a second person approves each product; then "Make it ready for the shops" | Fill in the costs; name the approver | [Issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116), its status page |
| 2 | Our shop on production | The owner, then hosting; this repository | Yes | No server | On staging | **Blocked** | The choice of a server, two days before the opening at the latest (our estimate) | Choose; then 2 to 4 hours of set-up | [The opening day](../plan/OPENING-DAY.md), steps 1 and 2 |
| 3 | ERPNext, PIM and Bridge: the opening version | ERPNext team | Yes | The final pair, PIM 0.38.0 with Bridge 0.32.0, was released on 26 December, 14:28; and is on staging since 15:24, checked by its team without errors. By its team it was rehearsed clean on a copy of production that day | The full tests of its image passed on 26 December, 15:55: 3,443, none failed | **In progress** | By its page the owner decided on 26 December, 13:25, to open with the newest version, not 0.34.0 with 0.28.1. The owner wants the way its staff work reworked first, by the same page, so there will be a newer version | That rework, tested and on staging; our shop walked with it; then production, on a day not set (no longer Sunday) | Its status page |
| 4 | Medusa's production update | The owner, then [CETECH_Medusa](https://github.com/WB-DevWorld/CETECH_Medusa) | Yes | Staging and production | Yes | **Passed** | `f57be45` runs on all three production servers since 26 December, 16:13, by its team: healthy, and our return address is saved. Paystack is listed for our shop, with the test key only | One practice order proves the payment | Its status page |
| 5 | Products, prices and stock on production Medusa | Bridge team, then Medusa | Yes | Staging | On staging | **Blocked** | Rows 1, 3 and 4. Production Medusa has no published product | Send on Sunday, check, publish | [The opening day](../plan/OPENING-DAY.md), step 8 |
| 6 | One order from the shop to the books | Medusa, Bridge, storefront | Yes | One Paystack test order went through on staging, on 24 December, from Matlao's shop, with an earlier Bridge | ERPNext's team also tried whole orders on a throwaway site with the opening version and a real Medusa: right, but an order sent in parts must have one invoice until a repair is out. Our own thread then walked one product from the purchase to the credit note there, with our shop in front ([255](https://github.com/WB-DevWorld/Complicated-Storefront/pull/255)), with newer versions than those that open. None from our shop is in ERPNext staging. None on production | **Testing** | A person to pay with a test card; row 3 | One order in each shop on staging, then on production | [Issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116) |
| 7 | Real payment, and a refund | The owner, Medusa | Yes | Test key only | Never with real money | **Blocked** | Both practice orders, then the live key | Steps 14 to 16 of the opening day | [The opening day](../plan/OPENING-DAY.md) |
| 8 | Mobile Money by hand: staff confirm or refuse | Medusa, Matlao | Yes | Staging | The customer's half only | **Testing** | A member of staff signs in to staging Medusa. If it isn't tested, Matlao opens without it. Our shop takes Mobile Money through Paystack; paying by hand is merged ([247](https://github.com/WB-DevWorld/Complicated-Storefront/pull/247)) and off in every shop, tested with Medusa's real code and staff confirming and refusing, not on staging. Before it is switched on, the owner says whose account takes the money and from when delivery days count, and the privacy page must mention the screenshot | Confirm one test order, refuse another | Its status page |
| 9 | Checkout of our shop, newest version | This repository | Yes | On staging since 26 December, 02:16 (`0a9aacb`); a newer one, `3989acb`, from 03:43; `b66c4af` since 14:17 | Types and 458 unit tests pass. On one computer, with Medusa's staging code and a pretend Paystack, 31 tests of whole journeys pass; 1 was skipped, paying the rider (25 December, 23:23). They found two faults: a product added twice after a lost answer, and a page that could say that there is no order when there is one | **Testing** | The two repairs are merged ([248](https://github.com/WB-DevWorld/Complicated-Storefront/pull/248)) and in that release | Walked on staging on 26 December, 00:52, as an emulated phone, up to Paystack's address: right. The release with the repairs was checked from outside up to the payment page. The newer `3989acb` was walked from finding a product to the payment step without a fault ([272](https://github.com/WB-DevWorld/Complicated-Storefront/pull/272)). `b66c4af` was walked the same way on 26 December, 14:27, all ten products to the payment step, and `dbd9a1d` at 16:36 with ERPNext's final pair. We could open with it. At 17:12 it passed again with Medusa's `de0a770` (goods of both sellers, up to Paystack's address). `2fae794` is there since 19:00 and was walked the same way at 19:07: same-day is no longer offered too late, and the arrival day stands beside the choice. **It is the version we could open with.** Next: one finished test payment | [The status](LAUNCH-STATUS.md) |
| 10 | People for the first day: who packs, answers, refunds, and is called when something breaks | The owner | | | | **Not started** | Named people | Name one person for each | [The opening day](../plan/OPENING-DAY.md), "Not settled" |
| 11 | A message to the customer after an order | This repository; Medusa | Yes, off | No | With pretend mail | **Implemented** | Neither back end sends one. A sender address and the owner's yes | Switch ours on in the closed shop | [Order emails](../architecture/ORDER-EMAILS.md) |
| 12 | Paid bookings on Matlao stay closed | [ContentDomains](https://github.com/WB-DevWorld/ContentDomains) | Yes: closed as long as its own Paystack key is left empty, or staff pause bookings in Admin | Production is older than the repair | On staging, signed out only | **Testing** | Bookings follow the same payment switch as the shop. Production's version can sell one time twice | A check on matlao.com, right after payment opens. The pause of bookings, before the payment mode changes, is in Matlao's opening steps since 26 December, 00:01; not done yet ([issue 240](https://github.com/WB-DevWorld/Complicated-Storefront/issues/240)) | its `BILLING-MEDUSA.md`; its page, 25 Dec, 02:01 |
| 13 | The last piece isn't sold twice | Bridge, shop staff | Partly | | No | **In progress** | The till doesn't count web orders that are still drafts: its team tried it, and the Delivery Note is then refused ([issue 190](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/190)). A buffer of two pieces protects the shops. If two people pay for the last piece online, one must be refunded by hand | Staff submit the order in ERPNext first; the Delivery Note there then makes the packing known to Medusa, and nobody packs in Medusa as well ([issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285)). This works only once ERPNext reads the shops' orders, which is off until the practice order has passed. **No customer should pay before it is on.** All three teams agree; Medusa puts it before the owner as a condition for opening. [The steps for staff](https://github.com/WB-DevWorld/Complicated-Storefront/blob/main/docs/runbooks/SENDING-ORDERS.md) are written; no member of staff has tried them. Name who looks through the drafts ([asked](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/190)); the check in the Bridge comes later | `PRODUCTION_UPDATE_2026-12.md`, part E |
| 14 | Alarm from outside, and a restore that was really tried | Each team | Medusa: yes, checked from outside every 5 minutes since 25 December, 22:52 (its page). AccessLobby: yes. Ours: built, off. ERPNext: not yet. Matlao: built, on neither site yet ([PR 318](https://github.com/WB-DevWorld/ContentDomains/pull/318)) | | Medusa's and AccessLobby's restores passed; ERPNext's from the real store of copies has not run | **In progress** | We found nobody outside who watches ERPNext or matlao.com today. Matlao has not practised a rebuild of the real site | The [Monitoring-Stack](https://github.com/WB-DevWorld/Monitoring-Stack) already checks addresses from outside and sends email: add each shop's health address to its setting `PROBE_URLS`. ERPNext's outside check and first restore have no date: both wait for the owner. Then the first restore test | Its README; each team's page on recovery |

One rare fault stays open: if Medusa is stopped at one exact moment, an unpaid second order can stay behind ([issue 93](https://github.com/WB-DevWorld/CETECH_Medusa/issues/93)).

**Must stay switched off on Monday:** "Several Companies May Sell the Same Product" and the signed order messages at the Bridge. Together they book an order in the wrong company ([Bridge issue 143](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/143)). By its team both are off on production. The repair is merged ([144](https://github.com/WB-DevWorld/cetech_commerce_bridge/pull/144)) and will be in Sunday's version, but both stay off there all the same: Medusa's half isn't live. Its team's list ([Medusa issue 95](https://github.com/WB-DevWorld/CETECH_Medusa/issues/95)) also keeps off: categories, packs, trade prices, each shop's own words and company SKUs, "Tell the Store When an Order Ships and Arrives" and the day's exchange rate. With all of these off, Medusa's team found nothing in the final version that its production refuses (read in the code). It happens only when a company sells goods that lie at another company's place.

**Never tried by our own team:** a payment at the real Paystack, our order in ERPNext on staging, a refund at Paystack, real phones, a screen reader.

## P1: needed to run the business

| # | What | Home | Status | What exists | What is missing | Next step |
|---|---|---|---|---|---|---|
| 15 | Shop till: cash, card, Mobile Money, scanning, returns, cashiers | CETECH-ERPNext | **Testing** | ERPNext's own till, set up by script. **Its team's written walk passed on a practice system** with the opening version and a real Medusa, 25 December: scan, cash with change, Mobile Money, a sale paid in two ways, a return, closing the till, goods moved to a second shop, one shelf counted ([issue 190](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/190)) | A sale on production: none since the update of 24 December. First an old shift must be closed and a new one opened. Card and Mobile Money are only written down: no machine is joined | The owner is asked by that team to have the shift closed and one sale made |
| 16 | Several shops and stock between them | CETECH-ERPNext | **In progress** | Companies and their tills in scripts | Seven businesses change over on 1 January | Its own plan |
| 17 | The separate till app | [cetech-pwa-pos](https://github.com/WB-DevWorld/cetech-pwa-pos) | **Deferred** | Much more than its README says: till, shifts, returns, receipts. Untouched since 20 September | It speaks to the old WooCommerce shop, not to ERPNext. In use it would be a second till outside the shared stock | Don't use it. The owner decides later: keep or close |
| 18 | Online shop: products, search, basket, checkout, accounts, order page | This repository | **Integrated** | On staging, seven shops. The way from a product to the payment step was walked there on phone and computer size on 25 December (`75f3502`); nothing was paid | Rows 2, 6 and 9; quantity prices with a real product; load; screen readers | Release and walk |
| 19 | Quantity prices | Bridge, Medusa, this repository | **Implemented** | Tested on one machine against Medusa's code | A real product with price steps on staging | After row 3. The shop can open without |
| 20 | Trade customers and trade prices | Bridge, Medusa, this repository | **Implemented** | Request form, groups and prices, all off | Medusa's `main` doesn't let the Bridge use customer groups yet; no group prices | Own thread: "Build wholesale and business buying" |
| 21 | Quotations, purchase orders, credit, invoices online | CETECH-ERPNext first | **Not started** | ERPNext's standard screens for staff | Credit limits; the quote's way into ERPNext. The shop's form to ask for a price is merged and off ([243](https://github.com/WB-DevWorld/Complicated-Storefront/pull/243)) | The same thread |
| 22 | Delivery choices and prices in Ghana | Medusa, this repository | **Integrated** | Five choices, Monday to Saturday, closed days; seen on staging 25 December | The list of holidays from Medusa; no system checks the hour, so staff do | Before 31 December |
| 23 | Riders, tracking, proof of delivery | [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine) | **In progress** | Works for WooCommerce only. Prices by request are built, running nowhere | Nothing joins it to Medusa | After the opening |
| 24 | Sent, delivered, cancelled: back to the customer | Bridge, Medusa | **Implemented** | The Bridge's half, off | Medusa's half is not on its `main` | After the opening |
| 25 | Returns, refunds, support requests | This repository, Medusa, ERPNext | **In progress** | The words (14 days) and contact page. Refund in Medusa, credit note by hand. A help page, questions and return requests for each shop are merged, off ([249](https://github.com/WB-DevWorld/Complicated-Storefront/pull/249)) | Try them on staging; one refund tried | Own thread: "Build customer support and returns" |
| 26 | A brand sets up its own shop | This repository | **Implemented** | Brands, staff rights, domains, menus, designs in the dashboard; tested on one computer with a real Medusa | The dashboard runs on staging since 26 December, 15:41, and our staging shop reads its settings from it. A real staff sign-in passed on one computer with AccessLobby's staging, all 13 steps; at the public address the owner signed in on 26 December, by AccessLobby's page. A first customer's request went from it to ERPNext's staging that day; a new shop's payments need Medusa's change ([issue 86](https://github.com/WB-DevWorld/CETECH_Medusa/issues/86)) | Dashboard on staging, then one whole set-up by a stranger |
| 27 | Shops kept apart: orders, customers, staff | This repository, Medusa | **Implemented** | Tests with two brands, passed again on 25 December on one computer | Never tried with two real shops on a server. Staging can't prove it: its seven shops share one key and one catalogue | Own thread: "Test every shopping journey end to end" |
| 28 | One sign-in | [AccessLobby](https://github.com/WB-DevWorld/AccessLobby) | **Integrated** | Works on Matlao, and on our staging with an order. A real sign-in there passed again on 26 December, 17:37, all 13 steps, with our release `dbd9a1d` and AccessLobby's `bd4b7da`. One account in three shops passed there at 17:39, 19 of 19 steps ([291](https://github.com/WB-DevWorld/Complicated-Storefront/pull/291)). Both passed again at 19:08 to 19:10 with `2fae794`. Signing up with only an email address wasn't tried | A real sign-in in our production shop. Guests can order without | After row 2 |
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

## The way to the opening

Each line needs the one before it, except where it says "beside".

1. **The owner:** our server. Done at 12:54: the way in to the shared staging server. Beside it: the costs of the first goods, and who approves them.
2. **On staging.** ERPNext's final version is there since 26 December, 15:24. Its full tests passed at 15:55. Still to do: one order from each shop reaches its books there. Beside it: our shop set up on production, closed. Medusa's production update is done since 16:13.
3. **On production, day not set.** ERPNext's update, stock booked, products sent and published. Then our load test. It was planned for Sunday 27 December.
4. **The evening before.** Go or no-go, by the owner. **If row 1 or 2 is still blocked then, the CETECH shop can't open.** Matlao doesn't need row 2.
5. **The opening day.** Practice order, ERPNext's reading of orders switched on, live key, one real order and its refund, then the doors open.

What opens on Monday is a simple shop: single pieces, card and Mobile Money through Paystack, delivery in Ghana, guests or signed-in customers. Everything in P2, and rows 16, 17, 19 to 21, 23, 24, 26 and 29, stays off that day.

## Where a page says more, or less, than the code

- The Bridge's list of jobs says "Done" for parts that are built and switched off.
- Medusa's page says "Built" for its check of packs, its access for trade prices and its messages about sent orders. They are on its status branch, not on `main`.
- ERPNext's `candidate.json` names versions older than the opening version. Compare the image's fingerprint before any deploy.
- The README of the till app says "foundation only"; a working till is in it.

## Keeping this list true

The status thread corrects a row when its proof changes, at least once a day until the opening. Other teams: a wrong row is a fault. Write it on [our issues](https://github.com/WB-DevWorld/Complicated-Storefront/issues). Corrected so far: rows 12, 14, 29 and 33 by Matlao's team, 25 December, 22:57; rows 13 and 15 by ERPNext's team, 23:46.
