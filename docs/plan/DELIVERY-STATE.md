# Delivery, pickup, sending and returns: where each part stands

From the Delivery Engine team, 25 December 2026, 23:15 Ghana time (UTC). It gives the proof behind rows 22 to 25 of [the readiness list](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/READINESS.md) and uses its status words. That list stays the one that counts. Correct this page when a proof changes.

**In one line:** the choices and prices are ready for the opening, which the owner moved to January 2028 on 27 December 2026. Everything after payment is done by people, in Medusa Admin and ERPNext, and no system tells the customer. [The steps for staff and riders](../runbooks/SENDING-ORDERS.md) say how.

**How we checked.** We read the `main` branch of this shop (`ba13f93`), CETECH_Medusa (`f57be45`), the Bridge (`5f62a29`), CETECH-ERPNext and ContentDomains. We also ran that Medusa on our own machine, with test payments on this shop's sales channel. **Nothing here was tried on staging or production by us,** and what we say about switches there is each team's own word.

## The shops on Medusa

| Part | Owner | Status | What exists, and the proof | What is missing | Next step |
|---|---|---|---|---|---|
| Delivery choices and prices in Ghana | Medusa; words in each shop | **Integrated** | Same day, next day, bus station, pickup. Seen on staging by this team, 25 December. [Decided](DELIVERY-ANSWERS.md) | Medusa checks neither the hour nor the town | Staff check both before sending |
| Closed days | Medusa holds the list; the shops and the Bridge read it | **In progress** | Agreed by all teams in [issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285). This shop shows 1 January on staging from its own record | Medusa's list on staging, then production | Before 31 December. Medusa says by 29 December if it will be late |
| "Paid to the rider" | Medusa ([PR 79](https://github.com/WB-DevWorld/CETECH_Medusa/pull/79), a draft); this shop's words | **Implemented**, off | The choice, its words, and now [written steps](../runbooks/SENDING-ORDERS.md#paid-to-the-rider) | The owner's yes to the steps, to Greater Accra only, and to who tells the price | After the opening |
| Packed, sent, delivered, picked up, by hand | Shop staff, in Medusa Admin | **Testing** | On our machine all five statuses reached the shop correctly: packed, sent, delivered, partly packed, picked up. Stock followed | One order on staging by a member of staff | With the practice order |
| The same, sent by ERPNext | Bridge, Medusa | **Implemented.** Packed: on in production, by its team's word. Sent and delivered: off | Packed works with the Bridge's key on our machine. **Sent and delivered are refused (403)** by Medusa's `main`; the repair is on its status branch | Reading orders from production Medusa. Medusa's repair on `main` | One practice order on production, the whole way. Keep "Tell the Store When an Order Ships and Arrives" off until the repair |
| Message to the customer: sent, ready, delivered | This shop for "ready"; nobody yet for the others | **Ready: Implemented**, off. The others: **Not started** | An [email when an order is ready to collect](../architecture/ORDER-EMAILS.md#ready-to-collect), written only after staff pressed it in ERPNext. Matlao shows notices inside its own site | For the email: the Bridge's version with the press and its switch, Medusa's notice, this shop's mail settings and the owner's yes. | Staff call or write on WhatsApp |
| Refund | Shop staff, in Medusa Admin and ERPNext | **Testing** | On our machine, full refunds worked before and after sending, delivery fee included | A real refund through Paystack; Mobile Money by hand | Step 16 of [the opening day](OPENING-DAY.md) |
| Goods that come back | Shop staff | **Testing** | Medusa's own return screen put the stock back on our machine | A rule for faulty or wrong goods. The owner chose on 26 December to leave the returns page as it is for now: 14 days, and staff ask about each such case | The owner looks at the rule again later |
| Hour and town checked by the system | Medusa ([PR 84](https://github.com/WB-DevWorld/CETECH_Medusa/pull/84), a draft) | **Implemented**, off | Refuses the Accra choices for another region | Review | After the opening |
| Riders' page, tracking, proof of delivery | Bridge (dispatch board and rider page) | **Implemented**, off | The page "Dispatch" in its documents | A trial with a rider; a tracking page in the shops | After the opening |
| Sellers' own ways of delivery, and handing their parts of orders to the Delivery Engine | This repository, area `delivery` | **Implemented**, off, 28 December | [Tests with a stand-in and with the real programs](../architecture/DELIVERIES.md#what-was-tried-with-the-real-programs) | Delivery HQ on a server, and D4 to D10 in [the requests](REQUESTS-TO-TEAMS.md) | January 2028 |
| Delivery abroad | The owner | **Blocked** | [A proposal](DELIVERY-ANSWERS.md) | The owner's decision, packed weights, a dollar region | After the opening |

## The WooCommerce shop (our plugin)

Not part of this shop's opening. Its team wrote on 25 December 2026 that it goes live "in January"; the owner's new date is not about it.

| Part | Status | Missing |
|---|---|---|
| Choices, prices, dates, pickup hours, pickup orders | **Integrated**: a pickup order passed on staging | A delivery order on staging. A repair is finished and waits for the owner's yes |
| Statuses with emails, customer page, riders' page, parcel labels | **Implemented**, off | A trial on staging by staff |
| Returns | **Implemented**, off | Asking for a return online; emails about a return |
| Order and tracking data for other systems (REST and webhooks), and the Bridge's reader for it | **Implemented**. The reader is off | One order through both on staging |

It doesn't handle orders from Medusa, and nothing in this shop's opening depends on it.

## What we ask of each team

| # | Team | What | When |
|---|---|---|---|
| 1 | Everyone | **One place where an order is packed.** Proposed by the ERPNext and Bridge team on 25 December, and we agree: an order that ERPNext has is packed from ERPNext (way A), any other in Medusa Admin (way B), never both. [The steps](../runbooks/SENDING-ORDERS.md#way-a-or-way-b). Medusa's team agrees and puts it in its guide (its PR 90). Matlao's own Ready and Sent buttons don't reach Medusa | Before Monday |
| 2 | Bridge and ERPNext | **Answered:** "Tell the Store When an Order Is Delivered" is on in production and stays on. **Still open:** reading orders from production Medusa is off until the owner says yes, after a practice order. All three teams recommend that no customer pays before it is on. Until then ERPNext still counts pieces that were sent, and the shop can sell them again unless somebody makes the Sales Order and Delivery Note by hand at once. The Bridge's team writes in issue 285 when reading is on and the practice order has arrived | Before the first customer |
| 3 | Shop staff | **Submit the Sales Order in ERPNext before packing.** A draft stops keeping its pieces aside once Medusa says packed. The Bridge's team confirms this reading of its code; nobody has tried it | From the first order |
| 4 | Shop staff | **Pickup:** submit the Delivery Note when the goods are set aside, not when they leave. Then Matlao's "ready to collect" comes at the right moment. Staff mark "picked up" in Medusa. **This changes once "Ready to Collect" is switched on:** then the press comes first and the Delivery Note is submitted at the counter. [Both ways](../runbooks/SENDING-ORDERS.md#pickup-once-ready-to-collect-is-switched-on) | From the first order |
| 5 | Bridge | **Our own riders and the bus:** only an ERPNext Shipment sends "on its way". A Delivery Trip sends "delivered" alone | After the opening |
| 6 | Bridge and ERPNext | Two pages say that Medusa tells the customer (the Bridge's page "Medusa", and ERPNext's page "Switches"). It doesn't | Bridge PR 140 |
| 7 | Storefront | **Done in the code, 26 December, not on a server yet.** A paid order could say "Cancelled" while staff undid a packing to pack again, because Medusa gives the *delivery* the status `canceled` then. The pages now say "Cancelled" only when the order itself is cancelled, and such a paid order counts for reviews too | With the next release |
| 8 | Storefront | **Done in the code, 26 December, not on a server yet.** For a pickup the pages say "Ready to collect" once staff pressed that in ERPNext, "Packed" when somebody only packed it in Medusa, and "Collected". The shop knows a pickup by its name in Medusa, which has to begin with "Pick up" | With the next release |
