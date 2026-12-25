# Discounts and codes

Staff make a discount in Medusa, under Promotions. Medusa decides who gets it and works out every amount. The shop only shows it.

| Part | State |
|---|---|
| A discount line in the basket, the panel at the side, checkout, the order page, the account's orders and the order email | Built, always on. It shows nothing when nothing comes off |
| A box for a code, in the basket and on the payment step | Built, **switched off** in every shop (`discountCodes` in the server's file, or in the dashboard's record for a shop in `SETTINGS_MAY_SELL`) |

Tested with CETECH Medusa's real code and pretend payments. Never used on staging.

## Read this before anybody makes a promotion

**Don't make a promotion with an end date, or with a limit on how often it is used or on what it may cost, until request [M11](../plan/REQUESTS-TO-TEAMS.md) is live on Medusa's server.** They repaired it on 24 December, and in our trials with a pretend Paystack everybody who paid got their order. It goes live after the opening. Until then, Medusa checks these once more after the customer has paid. If the promotion ended or was used up while somebody was on the payment page, Medusa refuses to make the order: they have paid and have no order. We saw this on 24 December, with a code for one use and with a promotion switched off during a payment. It is the same for discounts without a code, and for every shop on that Medusa.

To end a promotion safely before then, take it off at a quiet time, and look in Medusa for payments of that hour without an order.

## Making a promotion

- **Hold it to one shop.** Add the rule "Sales channel" with that shop's channel. Without it, the discount counts in every shop on that Medusa, Matlao too.
- **Mind the lowest price.** Medusa doesn't know it. The PIM keeps a lowest price for each product and that is the one place for it: don't keep a second one in Medusa or the shop. Its check in ERPNext is set to do nothing for now, so a promotion that goes too low warns nobody. Whoever makes the promotion must know the margin. ERPNext's team has a yes or no for each product, "may be discounted", on its list for after the opening (CETECH-ERPNext issue 116, 24 December).
- **A code is best in capitals.** The shop tries it as typed, and then in capitals.
- **An automatic discount's code is never shown**, so it can be a name for staff.

## Sale prices

A sale is a price list of the type "sale" in Medusa, not a promotion. The shop shows the old price, the new one and the percent.

- **Not yet for one shop only.** A price list can carry a rule on the sales channel. The basket follows it, but Medusa's product address doesn't, so the page would show the old price and the basket the sale price (tried on `ca288fa`, 24 December). Without the rule, the sale counts in every shop on that Medusa. Medusa's team is asked on CETECH_Medusa issue 64.
- **Keep to one price for each product in a sale.** With quantity prices, the customer pays the lower of the sale price and the step, and the table shows that. The shop can't show steps that belong to the sale list itself.

## How the shop behaves

- One code for each basket. A new code replaces the old one, unless it doesn't work for this basket. An automatic discount can come on top.
- Prices of the lines are shown before the discount. The subtotal, delivery, discount and total always add up.
- A code for free delivery works once the delivery is chosen, so the box is on the payment step too.
- A code that would bring the total to nothing is refused, because nobody can pay nothing at the payment company.
- A basket whose payment page is open is never changed. The customer goes on with a copy, and the code comes along.
- If a discount ends before the customer presses "Pay", or as they press it, the shop shows the new total first.

In the code: `src/lib/discount.ts`, `src/app/s/[storefront]/[country]/[lang]/basket/code/route.ts`, `Off` and `Code` in `src/components/checkout.tsx`. Tests: `tests/web/discounts.test.ts` and `tests/real/order.test.ts`.
