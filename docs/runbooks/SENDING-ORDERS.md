# Sending an order: steps for staff and riders

For the people who pack, send and hand over orders of the CETECH shop. Written by the Delivery Engine team on 25 December 2026 from the owner's delivery terms and Medusa's staff guides ([orders](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/STAFF-GUIDE-ORDERS.md), [Mobile Money and delivery](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/STAFF-GUIDE-MOMO-AND-DELIVERY.md)). The button order was tried on a test copy of Medusa. **No member of staff has tried it yet.**

**The customer gets no automatic message.** Wherever a step says "tell", call or write on WhatsApp.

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
4. **In ERPNext, submit the Sales Order before you pack.** The order arrives there as a draft, within about an hour. While it is a draft, only the shop's order keeps the pieces aside, and that ends as soon as you pack. The same pieces could then be sold again. If there is no draft yet, wait for it or ask the ERPNext team.
5. **In Medusa Admin, pack:** open the order, **Fulfill items**, choose the store, **Create Fulfillment**. The customer's page says "Packed".
6. **Hand over,** by the choice below, and mark it in Medusa.
7. **In ERPNext, submit the Delivery Note** when the goods leave, on the same day.

Packed, sent, delivered and picked up are marked in **Medusa Admin only**. Medusa's team agrees. It holds while the Bridge's switch "Tell the Store When an Order Is Delivered" is off on production, which the Bridge's team still has to confirm. If that switch is on, don't pack in Medusa.

## By the customer's choice

| Choice | Steps |
|---|---|
| **Same day, next day** | Give the rider the parcel, name, phone and address. Press **Mark as shipped** when the rider leaves. Press **Mark as delivered** when the rider confirms |
| **Outside Greater Accra, by bus** | 1. Take the parcel to the station named in the address. 2. The station calls the customer with its own fare, which the customer pays the station. 3. Press **Mark as shipped** only **after the customer agrees** the fare: from then on the packing can't be undone. 4. Press **Mark as delivered** when the customer has it |
| **Pickup** | 1. When it is packed, tell the customer that it is ready and exactly where. 2. At the counter, check the order number and the name. A customer's own rider needs the order number too. 3. Press **Mark as picked up**. Closed on Sundays. Kept for 14 days, with a reminder |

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

## When something goes wrong

| What happened | What to do |
|---|---|
| The customer refuses the station's fare | Bring the goods back. **Not marked as shipped:** cancel the fulfilment, then cancel the order. That refunds everything, the GHS 30 included. **Already marked as shipped:** use the next row |
| Goods come back after being marked as shipped | The packing can't be undone. Open a **return** in Medusa and receive it, which puts the stock back. Then refund under **Payments** |
| Packed by mistake, or the wrong items | Cancel the fulfilment and pack again at once. Until you do, the customer's page may say "Cancelled" |
| Nobody at the address | The rider calls, then the shop calls. Agree a new day. Don't press **Mark as delivered**. Whether a second trip costs anything is not decided: ask the owner |
| Pickup not collected after 14 days | Cancel the fulfilment, then the order. That refunds it in full |
| The customer changed their mind | Within 14 days, unused and in the original packaging. The cost of sending it back is taken off the refund |
| Wrong, damaged or faulty goods | Not decided for this shop yet. Take photos, don't refuse, and ask the owner |

**Cancelling a paid order refunds it.** Don't refund it a second time. For Mobile Money that staff confirmed by hand, Medusa only writes the refund down: send the money yourself. Correct ERPNext too, because the Bridge doesn't do that: a submitted Sales Order goes on keeping the pieces aside until somebody cancels it.
