# Buying as a business

What the shop has for somebody who buys a lot or buys for a business, who decides what, and what is still missing. **Written 25 December 2026.**

## Where each part stands

| Part | State | Who decides |
|---|---|---|
| Quantity prices for everybody | Built. Shown and charged where Medusa has them | ERPNext |
| Many products at once: [quick order](DESIGNS.md), sizes in one table | Built, on | |
| [Where wholesale begins](#where-wholesale-begins), as the last row of the price steps | Built. Shows nothing until ERPNext sends the number (T14) | ERPNext |
| Asking for a trade account | Built, off. [How](SIGN-IN.md#asking-for-trade-prices). Waits for the Bridge's side on staging | CETECH's sales team, in ERPNext |
| Trade prices for an approved business | Built, off. Waits for Medusa's addresses, after the opening ([T1 to T8](../plan/REQUESTS-TO-TEAMS.md#8-trade-prices-for-business-customers)). The business's own quantity prices show on the product page too, where Medusa has its January release (T6; on staging since 28 December 2026) | ERPNext; Medusa works it out |
| [Asking for a price](#asking-for-a-price) | Built, off | The shop's sales team |
| Buying an order again, sending a basket to whoever pays | Built, off. [How](BASKETS-AND-ORDERS-AGAIN.md) | |
| [Business name and tax number on an order](#the-business-on-an-order) | Built, off. Waits for the Bridge to read it (T12) | ERPNext makes the invoice, never the shop |
| The invoice in the account | Not built. The Bridge agreed how to hand it out (T11) and has to build that first | ERPNext |
| Credit terms and limits | Not built, and nothing in the shop mentions them. The owner has decided none | The owner, then ERPNext |
| Several buyers in one business, approval inside a business, group buying | Not built | |
| Packs of several units | Off, until the shared stock can't be oversold | Medusa and the Bridge |

**Rule for all of it:** the shop shows what ERPNext and Medusa say. It never decides that a business is approved, has credit or gets a price.

## Asking for a price

The basket, the quick order and each product's page get a link to `/quote`; the product's page in every design, also for a kind that is sold out. In Atlas its box about wholesale prices leads there, unless the shop has the form for trade accounts, which comes first. The customer changes the quantities, says who they are, and sends the list. Staff get it in one of two ways:

- **In the dashboard**, where the shop keeps [customers' questions](CUSTOMER-SUPPORT.md#the-list-in-the-dashboard) there (`support.list`). They answer on that page, and the customer has a private page to read the answer and agree. The mailbox only gets a notice.
- **As an email** at the shop's own address, the `email` of the record's `brand`, where it keeps no such list. Also when the dashboard is away, or when the request is too long for the list, so nothing is lost or cut.

**It is a question, and the page says so.** Nothing is ordered, paid, kept aside or promised, and nothing changes in Medusa.

| | |
|---|---|
| Who may ask | Anybody, also without an account and in a country where nobody can pay online |
| How many | Up to 100,000 of each and 50 different products. Stock is no limit: large buyers ask for more than there is. Something sold out or without a price can be asked for too |
| The email to staff | Each product with its code, how many, the shop's price for that many and the stock at that moment. For an approved business its own price for that many, or for one piece where Medusa doesn't tell the shop its quantity prices (before its January release). The customer's name, business, tax number, email, phone, town and note. Whether the email address is confirmed by a sign-in, or only typed. An answer goes to the customer |
| "We have your request" | Only when the dashboard or the mail service has said yes. From the dashboard, the customer comes to their private page. With an email it has a number such as `Q-401ACFAF` that is also in the email. Otherwise the page says that nothing was sent and keeps what was typed |
| What was typed, after a request that didn't go out | Goes back to that browser only, in an encrypted cookie, for 15 minutes |
| The same form twice on one day | Is one email with one number |
| Limits in a day | 5 requests from one email address, 20 from one visitor, 200 to one shop. The last two are counted [over all copies that share a store](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts), otherwise by each copy. The first follows [the marks of sent emails](ORDER-EMAILS.md#where-the-marks-are) |

**In the list** stands the same, except the stock: the customer reads it on their page too, and the shop's pages don't show how many there are. Its first line says when the email address is confirmed by a sign-in. Without that line, nobody has checked who it is.

ERPNext has a record for quotations, and the Bridge team agreed to take these requests there later (T10). Until then staff make the quotation there by hand; the dashboard's page lists the steps.

**When the customer accepts** the price, staff make the order in ERPNext and take the payment as they do for any order outside the shop. The shop's checkout can't charge an agreed price.

### Switching it on

The platform owner ticks "Customers may ask for a price for many" in the dashboard, under Countries and payment, for a shop named in [`SETTINGS_MAY_SELL`](PUBLISHED-SETTINGS.md). Or `"quoteRequests": true` in the shop's record in the server's file. It also needs [`orderEmails`](ORDER-EMAILS.md#switching-it-on) and `brand.email`; without them the page answers 404 and no link shows. Before it is switched on:

1. Somebody reads that mailbox every working day and may quote prices.
2. The shop's privacy page says that these requests go to the shop by email, and are kept in the dashboard where it has the list. The form links to that page.

In the code: `src/lib/quotes.ts`, `src/components/quote.tsx`, `src/components/catalogue/ask-price.tsx` for the product's page, `src/text/quote.ts`. Tests: `tests/web/quotes.test.ts`, `tests/access/pages.test.ts`, and shop and dashboard together in `dashboard/tests/support.test.ts`.

## Where wholesale begins

ERPNext may say from how many pieces the sales team would rather name a price. The table of price steps then ends with a row of its own, for example "10 – 30: GH₵110.00" and "31 or more: GH₵110.00, or ask for a wholesale price".

- **The price stays in that row.** Anybody may still buy as many at the last step's price, and the basket charges exactly that.
- The link leads to `/quote` with that quantity. Where the shop takes no such requests, it leads to the form for trade prices. Where it takes neither, the table is as it was.
- The number counts pieces. On a pack it becomes the first number of packs that holds as many.
- A number inside an earlier step moves the row to the last step: a lower price that anybody gets is never hidden behind a question. Without price steps, or where the last one ends, there is no row.

The field is `cetech_wholesale_from`, on the variant. The ERPNext team agreed to the name on 26 December 2026 ([CETECH-ERPNext issue 206](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/206), part B); it stands once in the code, in `src/commerce/wholesale.ts`. Tests: `tests/unit/wholesale.test.ts`, `tests/web/quotes.test.ts`, `tests/access/designs.test.ts`.

## The business on an order

With `"buyerDetails": true` in the shop's record, the checkout's address form has a part "Buying for a business?". It is shut until somebody opens it, and nobody has to fill it in. It takes the business's name and, if they like, its tax number (TIN). A number without a name is sent back.

| | |
|---|---|
| Where it goes | On the basket as `metadata.cetech_buyer = {"business_name", "tin"}`. Medusa copies a basket's notes to the order, and a copy of the basket keeps it |
| Who reads it | The Commerce Bridge, for the invoice (T12). ERPNext makes the invoice. A customer it knows already is never overwritten: staff see the difference |
| What it changes | Nothing else. Nobody has checked it, so it gives no price, no approval and no right |
| Where the customer sees it | In the next steps of the checkout, on the page after the order, and on the order in their account. Not on the page with the private link and not in the order's email: others may read those |
| Taking it out again | Empty both boxes. The shop then sends an empty text, which makes Medusa drop the note |

**Switch it on only when the Bridge reads the field**, tried on staging with one order. The page promises that the business stands on the invoice. The dashboard's box, "Customers may name the business they buy for", is beside the one for price requests.

In the code: `src/lib/buyer.ts`, `src/text/buyer.ts`, the address form in `checkout/page.tsx`. Tests: `tests/web/buyer.test.ts`, `tests/web/wrong-box.test.ts` (switched off), `tests/real/account.test.ts` (Medusa's real code).
