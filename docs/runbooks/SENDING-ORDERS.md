# Sending an order: steps for staff and riders

For the people who pack, send and hand over orders of the CETECH shop. Written by the Delivery Engine team on 25 December 2026 from the owner's delivery terms and Medusa's staff guides ([orders](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/STAFF-GUIDE-ORDERS.md), [Mobile Money and delivery](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/STAFF-GUIDE-MOMO-AND-DELIVERY.md)). The button order was tried on a test copy of Medusa. Way A follows [the ERPNext team's answer of 25 December](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285#issuecomment-8078977034); we haven't tried it. **No member of staff has tried either way yet.**

**The customer gets no automatic message.** Wherever a step says "tell", call or write on WhatsApp. An email for "ready to collect" is built and [off in every shop](../architecture/ORDER-EMAILS.md#ready-to-collect).

The dashboard shows these steps on each order, for the step it is at: [leading staff through the work](../architecture/STAFF-WORKFLOW.md#orders). Change both together.

## Every order

1. **Is it paid?** Pack only when the payment says **Captured**. Medusa lets you pack an unpaid order, so look first.
2. **Is the address right for the choice?** Same day and next day are for Greater Accra only. If the address is elsewhere, call before packing.
3. **Which day?** The time that counts is when the payment was confirmed.

   | Choice | Paid | Goes |
   |---|---|---|
   | Same day | Before 3:00 pm, Monday to Saturday | Today |
   | Same day, free from GHS 10,000 | Before 1:00 pm | Today |
   | Same day, paid later or on a Sunday | | The next delivery day |
   | Next day | By 5:00 pm | The next delivery day |
   | Next day | After 5:00 pm | One delivery day later; on a Saturday, still Monday |

   Delivery days are Monday to Saturday. There are no deliveries on Friday 1 January 2027.
4. **Way A or way B?** Look below, before you pack. Finish an order the way you started it.

## Way A or way B

Search the Sales Orders in ERPNext for the shop's order number (the field **Store order number**).

| What you see | Way |
|---|---|
| Medusa already shows a fulfilment on the order | Somebody has packed it. Don't pack it again, and don't submit a Delivery Note. Only mark it, as below |
| The order is in ERPNext | **A.** This is the normal way |
| Not there, and the ERPNext team has said that reading orders is **on** | Wait: it can take an hour. Still not there after two hours: ask the ERPNext team. Don't pack yet |
| Not there, and the order was placed **before** reading was switched on | Don't pack it. Send its number to the person who looks after ERPNext. If the store app there shows the order, that person presses **Make its draft Sales Order**, and it goes on by way **A**. If the store app doesn't show it: **B** |
| Not there, and the ERPNext team has said that reading orders is **off** | **B** |

The ERPNext team says before the opening, in [issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285), whether reading is on. On 25 December it was **off** on production. If nobody can tell you, ask before you pack.

**Way A: start in ERPNext**

For a shop's order, newer versions of ERPNext show a line of steps over the form, with one main button. It reads **Submit the Sales Order** on the Sales Order, and **Send it out** on the Delivery Note, or **Hand it over** when the customer collects. ERPNext's own **Submit** does the same. Use either, once.

1. **ERPNext:** submit the **Sales Order**, if it is still a draft. This keeps the pieces aside for the customer.
2. **Pack the goods.** Do **not** press **Fulfill items** in Medusa Admin.
3. **ERPNext:** submit the **Delivery Note** when the goods leave. For a pickup: when they are packed and set aside.
4. **Medusa Admin:** within minutes the order shows a fulfilment that the system made. On that one, press **Mark as shipped**, **Mark as delivered** or **Mark as picked up**, as below. If it hasn't come after an hour, ask the ERPNext team. Don't make one yourself.

**Way B: only Medusa Admin**

1. **Medusa Admin:** open the order, **Fulfill items**, choose the store, **Create Fulfillment**.
2. Hand over and mark it, as below.
3. **As soon as it is packed, not at the end of the day,** send the order number and the items to the person who looks after ERPNext. That person makes the Sales Order and submits its Delivery Note by hand. Until then ERPNext still counts the pieces, and the shop can sell them again. This Delivery Note makes no second fulfilment in Medusa.
4. Keep the list of these orders. When reading is switched on, the ERPNext team marks them "Dealt With by Hand", and nobody makes a draft of them.

## By the customer's choice

**Take the receiver's name, address, phone and bus station from the order in Medusa** or from the order's page in the dashboard, never from ERPNext's printed Delivery Note. The ERPNext team found on 28 December that the printed one names only who paid, and can carry the address of an earlier receiver. It saw this with orders of the WooCommerce shop; nobody has checked it for orders from Medusa. This stays until its repair is released and tried.

The buttons are in Medusa Admin and are the same for both ways.

| Choice | Steps |
|---|---|
| **Same day, next day** | Give the rider the parcel, name, phone and address. Press **Mark as shipped** when the rider leaves. Press **Mark as delivered** when the rider confirms |
| **Outside Greater Accra, by bus** | 1. Take the parcel to the station named in the address. 2. The station calls the customer with its own fare, which the customer pays the station. 3. Press **Mark as shipped** only **after the customer agrees** the fare: from then on the packing can't be undone. 4. Press **Mark as delivered** when the customer has it |
| **Pickup** | 1. When it is packed, tell the customer that it is ready and exactly where. 2. At the counter, check the order number and the name. A customer's own rider needs the order number too. 3. Press **Mark as picked up**. Closed on Sundays. Kept for 14 days, with a reminder |

### Pickup, once "Ready to Collect" is switched on

**Off. Not for the opening.** The ERPNext team says in [issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285) when it is on for this shop. From then on, for an order that ERPNext has:

1. Submit the Sales Order, pack, and set the goods aside.
2. In ERPNext, press **Ready to Collect** on the Sales Order, on its Delivery Note or on the store order: one of them, once. Older versions have it only on the store order. The customer's page then says "Ready to collect". **Don't submit the Delivery Note yet:** it moves to step 4. Pressed too early: **Not Ready After All** takes it back, as long as not everything is handed over. If you already told the customer, call them.
3. Tell the customer that it is ready **and exactly where to come**. Once the email is on, it does this with the shop's store address and opening hours. If the goods wait anywhere else, such as in a warehouse, call the customer: the email doesn't know that.
4. At the counter, when the customer has the goods, submit the **Delivery Note**. Until Medusa accepts the Bridge's message for this, press **Mark as picked up** in Medusa Admin too.

## Paid to the rider

**Off. Don't use this part until the owner has said yes to it.** Our proposal, for Greater Accra:

**Staff**

1. The goods are already paid. The order shows GHS 0 for delivery because the customer pays the rider.
2. Before the parcel leaves, ask the rider for the price to this address.
3. Tell the customer that price, and wait for a yes. Write the price and the time of the yes in a note on the order.
4. Give the rider the parcel and the agreed price. Then press **Mark as shipped**.
5. If the customer says no: offer pickup, or cancel the order and refund it in full.

**Rider**

1. Take only the agreed price. Never ask for more at the door.
2. Never take money for the goods. They are paid.
3. The money for the ride is between you and the customer. Don't bring it to the shop.
4. Tell the shop when the customer has the parcel, or why not.

## The practice order

Before the first customer, one member of staff who has never done it takes one paid order on staging from "paid" to "delivered". It shows whether these steps can be followed. **Not done yet.**

**Before they start,** somebody else checks: the order is on staging and paid with a test card; its number; the person can sign in to staging's ERPNext and Medusa, and to the [dashboard](https://staging-shops.cetechbpa.com) with a role that sees orders; the goods are test goods or an empty box. **Nothing here is a real sale.**

**On staging two things differ from a real shop.** A paid order can already be submitted in ERPNext, because staging may do that by itself; in the real shop staff submit it. And nobody has yet seen on staging that the Delivery Note makes Medusa say "Packed". If it doesn't within fifteen minutes, stop there and write it down: it is a fault of the systems, not of the person. Don't press "Fulfill items" to get past it.

**What the person gets,** and nothing more:

> 1. Open `https://staging-shops.cetechbpa.com` and sign in.
> 2. Under "Orders to pack", open the order with the number we gave you.
> 3. Do what the page says, until it says "This order is finished". We are the rider, and the customer on the phone.
> 4. Say out loud when you don't know what to press. Don't guess.

If the dashboard shows no orders yet, they start in staging's Medusa: open the order, and follow this page from [Every order](#every-order).

**Whoever watches** doesn't help until the person has been stuck for two minutes. They write down, for each step: what the person looked for, what they pressed, and how long it took. It has passed when all of these are true:

- They saw by themselves that the order was paid before they packed it.
- ERPNext has one submitted Sales Order and one submitted Delivery Note for it, with the right goods and the right company.
- Medusa has one fulfilment, made by the system and not by hand, marked as shipped and as delivered (or as picked up).
- The customer's page of the order says the same.
- They never needed an answer that isn't on this page or on the order's own page.

Afterwards somebody else pays it back, as the readiness list asks. Each place where the person stopped is repaired here **and** on the order's page, and tried again.

## When something goes wrong

| What happened | What to do |
|---|---|
| The customer refuses the station's fare | Bring the goods back. **Not marked as shipped:** undo the packing (below), then cancel the order in Medusa. That refunds everything, the GHS 30 included. **Already marked as shipped:** use the next row |
| Goods come back after being marked as shipped | The packing can't be undone. Open a **return** in Medusa and receive it, then refund under **Payments**. Way A: ERPNext needs a return against the Delivery Note too |
| Packed by mistake, or the wrong items | Undo the packing and pack again at once. Until you do, the page of a shop on this platform shows no delivery status (until its next release it may say "Cancelled") |
| Nobody at the address | The rider calls, then the shop calls. Agree a new day. Don't press **Mark as delivered**. Whether a second trip costs anything is not decided: ask the owner |
| Pickup not collected after 14 days | Undo the packing (below), then cancel the order in Medusa. That refunds it in full |
| The customer changed their mind | Within 14 days, unused and in the original packaging. The cost of sending it back is taken off the refund |
| Wrong, damaged or faulty goods | No fixed rule for this shop for now (the owner, 26 December; to be looked at again). Take photos, don't refuse, and ask the owner each time |

**To undo a packing.** Way A: cancel the Delivery Note in ERPNext, **and** cancel the fulfilment in Medusa, because the system never cancels anything there. Way B: cancel the fulfilment in Medusa, and tell the person who looks after ERPNext, who corrects the papers made by hand.

**Cancelling a paid order refunds it.** Don't refund it a second time. For Mobile Money that staff confirmed by hand, Medusa only writes the refund down: send the money yourself. Correct ERPNext too, because the Bridge doesn't do that: a submitted Sales Order goes on keeping the pieces aside until somebody cancels it.
