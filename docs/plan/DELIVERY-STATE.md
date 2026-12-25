# Delivery, pickup, sending and returns: where each part stands

From the Delivery Engine team, 25 December 2026, 23:15 Ghana time (UTC). It gives the proof behind rows 22 to 25 of [the readiness list](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/READINESS.md) and uses its status words. That list stays the one that counts. Correct this page when a proof changes.

**In one line:** the choices and prices are ready for Monday. Everything after payment is done by people, in Medusa Admin and ERPNext, and no system tells the customer. [The steps for staff and riders](../runbooks/SENDING-ORDERS.md) say how.

**How we checked.** We read the `main` branch of this shop (`ba13f93`), CETECH_Medusa (`f57be45`), the Bridge (`5f62a29`), CETECH-ERPNext and ContentDomains. We also ran that Medusa on our own machine, with test payments on this shop's sales channel. **Nothing here was tried on staging or production by us,** and we can't see which switches are on there.

## The shops on Medusa

| Part | Owner | Status | What exists, and the proof | What is missing | Next step |
|---|---|---|---|---|---|
| Delivery choices and prices in Ghana | Medusa; words in each shop | **Integrated** | Same day, next day, bus station, pickup. Seen on staging by this team, 25 December. [Decided](DELIVERY-ANSWERS.md) | Medusa checks neither the hour nor the town | Staff check both before sending |
| Closed days | Medusa holds the list; the shops and the Bridge read it | **In progress** | Agreed by all teams in [issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285). This shop shows 1 January on staging from its own record | Medusa's list on staging, then production | Before 31 December. Medusa says by 29 December if it will be late |
| "Paid to the rider" | Medusa ([PR 79](https://github.com/WB-DevWorld/CETECH_Medusa/pull/79), a draft); this shop's words | **Implemented**, off | The choice, its words, and now [written steps](../runbooks/SENDING-ORDERS.md#paid-to-the-rider) | The owner's yes to the steps, to Greater Accra only, and to who tells the price | After the opening |
| Packed, sent, delivered, picked up, by hand | Shop staff, in Medusa Admin | **Testing** | On our machine all five statuses reached the shop correctly: packed, sent, delivered, partly packed, picked up. Stock followed | One order on staging by a member of staff | With the practice order |
| The same, sent by ERPNext | Bridge, Medusa | **Implemented**, off | Packed works with the Bridge's key. **Sent and delivered are refused (403)** by Medusa's `main`; the repair is on its status branch | Medusa's repair on `main`. A rule for pickup and for our own riders, below | After the opening. Keep "Tell the Store When an Order Ships and Arrives" off |
| Message to the customer: sent, ready, delivered | Nobody yet | **Not started** for this shop | Medusa has no part that sends messages. Matlao shows notices inside its own site | A sender, and a decision which system it is | Staff call or write on WhatsApp |
| Refund | Shop staff, in Medusa Admin and ERPNext | **Testing** | On our machine, full refunds worked before and after sending, delivery fee included | A real refund through Paystack; Mobile Money by hand | Step 16 of [the opening day](OPENING-DAY.md) |
| Goods that come back | Shop staff | **Testing** | Medusa's own return screen put the stock back on our machine | One rule for faulty or wrong goods, asked of the owner on 25 December | The owner's answer |
| Hour and town checked by the system | Medusa ([PR 84](https://github.com/WB-DevWorld/CETECH_Medusa/pull/84), a draft) | **Implemented**, off | Refuses the Accra choices for another region | Review | After the opening |
| Riders' page, tracking, proof of delivery | Bridge (dispatch board and rider page) | **Implemented**, off | The page "Dispatch" in its documents | A trial with a rider; a tracking page in the shops | After the opening |
| Delivery abroad | The owner | **Blocked** | [A proposal](DELIVERY-ANSWERS.md) | The owner's decision, packed weights, a dollar region | After the opening |

## The WooCommerce shop (our plugin)

Not part of Monday's opening. It goes live in January.

| Part | Status | Missing |
|---|---|---|
| Choices, prices, dates, pickup hours, pickup orders | **Integrated**: a pickup order passed on staging | A delivery order on staging. A repair is finished and waits for the owner's yes |
| Statuses with emails, customer page, riders' page, parcel labels | **Implemented**, off | A trial on staging by staff |
| Returns | **Implemented**, off | Asking for a return online; emails about a return |
| Order and tracking data for other systems (REST and webhooks), and the Bridge's reader for it | **Implemented**. The reader is off | One order through both on staging |

It doesn't handle orders from Medusa, and nothing on Monday depends on it.

## What we ask of each team

| # | Team | What | When |
|---|---|---|---|
| 1 | Everyone | **One place where an order is marked.** Our proposal: staff do it in Medusa Admin until the Bridge's switches are proven. Never in both. Matlao's own Ready and Sent buttons don't reach Medusa. **Medusa's team agrees** ([25 December, 23:07](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285#issuecomment-8078653776)), if row 2 is "off" | Before Monday |
| 2 | Bridge and ERPNext | Say whether "Tell the Store When an Order Is Delivered" is on in production. If it is, staff must not pack in Medusa. **Not answered yet** | Before Monday |
| 3 | Shop staff | **Submit the Sales Order in ERPNext before packing in Medusa.** Raised by Medusa's team, and read by us in the Bridge's code (`open_orders`): a draft stops keeping its pieces aside once Medusa says packed, not only once it says sent | From the first order |
| 4 | Bridge and Matlao | **Pickup, before that switch is used:** ERPNext's Delivery Note is made when the goods leave, and Matlao reads it as "ready to collect". A customer would be told "ready" after collecting, and "collected" never comes | After the opening |
| 5 | Bridge | **Our own riders and the bus:** only an ERPNext Shipment sends "on its way". A Delivery Trip sends "delivered" alone | After the opening |
| 6 | Bridge and ERPNext | Two pages say that Medusa tells the customer (the Bridge's page "Medusa", and ERPNext's page "Switches"). It doesn't | When convenient |
| 7 | Storefront | **A paid order can say "Cancelled".** When staff undo a packing to pack again, Medusa gives the delivery status `canceled` while the order is open and paid. The order pages then show "Status: Cancelled". Better: show nothing unless the order itself is cancelled. `src/auth/bought.ts` leaves such an order out for reviews too | After the opening. Until then staff pack again at once |
| 8 | Storefront | For pickup, "Packed" and "Delivered" are Medusa's words. "Ready to collect" and "Collected" would be clearer | After the opening |
