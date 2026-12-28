# Buying from several sellers at once

What a customer sees in a store where several businesses sell: whose each product is, a delivery for each seller, one payment, and an order seller by seller. What the back end does with such an order is in [each seller's part of an order](ORDER-PARTS.md).

**State, 28 December 2026: built, switched off in every shop.** **VERIFIED** with a pretend Medusa (`tests/web/sellers.test.ts`), with CETECH Medusa's real code and a pretend Paystack (`tests/real/sellers.test.ts`), and with the built dashboard and back end (`dashboard/tests/order-parts.test.ts`). Nobody has tried it on staging. A payment that is divided between the sellers still waits for M15 in [our requests](../plan/REQUESTS-TO-TEAMS.md).

**A shop with one seller has none of this.** Its pages and its calls to Medusa are the same as before; the tests from before run unchanged.

## Switching it on

`"marketplace": true` in the shop's record. A business that [opens a marketplace](OPENING-A-STORE.md#a-marketplace) has it from the start. For another shop the platform owner ticks "This shop is a marketplace" under Connections, or it stands in the server's file. The shop's server follows the dashboard only for shops named in `SETTINGS_MAY_SELL`. It says how the shop reads goods and deliveries; whether a business may sell there is still decided in [the registry](BACK-END.md). `returnRequests` adds the form to send goods back. For parcels and returns the dashboard also needs `parts` in `BACKEND_PARTS`.

**Go back:** take it out where it was set. Not ticked in the dashboard, the file decides. Orders that were made stay as they are, and are shown as one.

**Never switch it on before a payment can be divided.** Medusa would then take one undivided payment for everybody's goods.

## Whose the goods are

Our back end writes `core.place` (the seller's place) and `core.seller` (its name) on each product of another business, and `core.place` on each of its deliveries ([how an offer sits in Medusa](STORES-AND-SELLERS.md#how-an-offer-sits-in-medusa)). Goods and deliveries without a place are the store's own, and carry the company's name from ERPNext or else the shop's. When a place has no name yet, the page says "Another seller" and never guesses.

## At the checkout

- The basket names the seller under each line, and lists the deliveries of each.
- The delivery page has one box for each seller, with only that seller's choices. All must be chosen. A shop's `mixedBy` doesn't count here.
- A seller with nothing on offer for the address stops the order there. The page says so and leads back to the basket.
- The last step lists each delivery with its price.
- Two sellers who both send by bus get their two stations in one line of the address.

**Medusa leaves a stray delivery on a basket.** When the only delivery on it belongs to goods that were taken out, it stays, and is charged beside the next one. With two or more, Medusa clears it away by itself. So before each payment the shop compares what is on the basket with what is still needed. When something is left over, the customer chooses again, and saving makes Medusa look at the basket afresh (`outOfDate` in `src/lib/basket.ts`).

## The order's page

The page asks the dashboard, which asks the back end (`parts/customer/look`), for at most 1.5 seconds. It shows each seller's goods, how far they are, each parcel with its carrier and number, what went back, and until when goods can be returned. The customer never sees a commission or the name of a member of staff.

**When nobody answers,** the page still names the sellers and says how far their goods are, from Medusa alone. The shop then leaves the dashboard alone for 15 seconds.

**Returns** go to the seller, not to the store's staff. The form offers only what can still come back. Each form has a key, so one that is sent twice asks once. When nobody knows whether it arrived, it comes back filled in, with the same key.

## Not there yet

- No email tells the customer of a seller's answer or parcel. They read it on the order's page.
- On the product page the seller's name leads to [the seller's own page](SEARCH-ALL-STORES.md#a-sellers-page). In the basket and on the order it isn't a link.
- Goods for pick-up count as "Ready to collect" once the seller marks them as sent.
- The French words are by a machine. **RECOMMENDED:** let a person read them before a shop opens in French.
