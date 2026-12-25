# Trust and service: sold, viewing, customers, same-day delivery, the store

What a product page can say about how the shop is doing and how it serves people nearby. Staff set each part in the dashboard, under "Trust and service". **Built, and off until staff fill it in.** **VERIFIED** against the code and its tests on 24 December 2026.

The rule behind it: a number that the shop can count is counted, and nobody can type it. A number only the business knows is typed from its own records. Nothing is made up, and no countdown or "only today" is invented.

## The parts

| On the page | Where it comes from | Staff choose |
|---|---|---|
| "126 sold" | Pieces in orders made here, added up by the dashboard for the last 7, 30, 90 or 365 days. The days stand in the words, or in the hint on a short label | From how many pieces it shows, over how many days |
| "3 people viewing this product" | Pages of the product that are open now ([below](#how-viewing-is-counted)) | From how many people it shows, never below two |
| "10,000+ customers" | The number in the business's own records, rounded **down** | The number |
| Rating on Google | The figures of the business's own page there, copied by staff, always beside a link to that page | The link, the rating and the number of reviews together |
| Rating of the shop | The average of all approved [reviews](PUBLISHED-SETTINGS.md) here. The theme `atlas` shows it when no Google page is set | Whether reviews are on |
| Same-day delivery | A promise staff write | Where, before what time, on which days, a page about it. **The shop knows only the public holidays in the server's file:** say any other in the notice ([why](DELIVERY-CHOICES.md#the-days-of-delivery)) |
| "Where do you want this item?" | Medusa's delivery choices and prices, sorted into near, farther away and collecting | The name of the near area, until Medusa sends it (`cetech_delivery.area`) |
| The store's address, directions, opening times | Staff | All of it, on the product page and in the footer. Market also has it in the header, under "Visit us". A day left out shows as closed |
| Marks of cards and wallets | Staff | Which ones. **Tick only what the payment page really takes.** With none, the names of the ways to pay show |
| Invitation for businesses | Always there while it is ticked. It opens the form for trade prices where the server has one (`tradeRequests`), and WhatsApp until then | On or off |

Same-day delivery and the store show only in the country the goods leave from.

The settings are `signals` in the shop's record (`src/settings/signals.ts`). The words "cart and wishlist" or "basket and saved" are `brand.words`.

## How "sold" is counted

1. When the shop sees an order made, it adds the pieces of each product to the [day totals](MEASURING.md#how-it-travels), once for each order. Only for a shop that shows them. No customer, basket or order number goes along.
2. The dashboard adds them to its rows, and answers `GET SETTINGS_URL/sold` with one sum for each shop and product.
3. The shop asks once a minute and keeps the last answer when the dashboard is away. It logs `sold_unavailable` once.

The same sums choose the "Best sellers" on the front page of the theme Atlas: products with at least the number of pieces that staff chose, most sold first, that can be bought now. With fewer than four of them the row stays away.

**Limits.** An order is missing when the customer pays and never comes back to the shop. Refunds and cancelled orders are not taken off. Medusa's team has built a count without these two faults, held until after the opening ([issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121), row 55). When it is live, step 1 and 2 can go.

## How "viewing" is counted

An open product page says "open" with the product's id, ten seconds after it opened and then every 30 seconds, while somebody can see it. The shop counts these in memory for the turn of 30 seconds, and the last whole turn is the answer. There is no cookie and no number for the visitor, so two windows of one person count as two. Nothing is logged, kept or sent on. Programs that say what they are don't count. With a second copy of the shop, each would show its own visitors.

## Switching it on

1. The dashboard goes online **before** the shop with this part, because the shop asks it for sums it must know.
2. Staff fill in the parts and publish.
3. The shop's privacy page says that orders and open pages are counted without personal data.

## What the picture asks for, field by field

[Issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121) is the shared list of every piece of data the product page shows: where it comes from, whether it is there, and which team closes the gap. The page reads the agreed fields already (`src/commerce/extras.ts`), and a part without data is left out.
