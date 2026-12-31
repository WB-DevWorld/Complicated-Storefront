# Shopping journeys: what was tried, and what was not

Whole journeys, from the owner's list of 25 December 2026. "Tried" means that somebody or a test went the whole way and looked at the result. Reading the code doesn't count. Correct a row in the pull request that changes it.

**Where:** *Own machine* is this shop with CETECH Medusa's real code and a pretend Paystack (`tests/real/`). *Pretend* is the shop with a pretend Medusa (`tests/web/`). *Staging* is the hosted staging shop, walked with a browser of a phone's and a computer's size. No real phone was used.

## The opening, in January 2028

| Step | Tried | Not tried |
|---|---|---|
| Find a product | Staging, 25 December (release `75f3502`) and again 26 December (`3989acb`): country, home, search with a typing mistake, no result, filters, sorting, brands, product page. No fault | The opening's own products, which aren't there yet |
| Basket | Staging, both days: add, press twice, more than the stock, remove, quick order, Buy Now. Own machine: quantity prices, packs, a sale, two sellers | |
| Checkout | Staging, both days: empty and wrong boxes, each delivery choice, the bus without a station, the rider, a move to another region | A person with a screen reader |
| Payment | Staging: up to the payment step. Pay was not pressed on 25 or 26 December; on 24 December the way to Paystack's page was. Own machine: paid, not paid, another amount, two tabs, the last piece sold | **A payment at the real Paystack, in test mode or with real money.** Needs a person with the test card |
| Confirmation | Own machine: the order page after paying, also when the answer was lost or the customer came back in another browser | Coming back from the real Paystack. The order email with a real mail server: it is off |
| Follow the order | Own machine: the private link in another browser, and its refusal in another shop | "Sent" and "delivered": they need ERPNext to send them back |
| The order in ERPNext | [Practice system](WHOLE-CYCLE.md), 26 December: company, total and stock | On staging, and the tax. With the Bridge's team, after the test payment |
| Refund | | All of it |

## When something goes wrong

Own machine, 25 December 2026, `tests/real/trouble.test.ts`, on the Medusa code that staging runs (`f57be45`):

| What happens | What the customer gets |
|---|---|
| Paystack tells Medusa three times at once, while the customer comes back in two tabs | One order. The stock is held once |
| Medusa makes the order, and its answer gets lost | "We are checking your payment, do not pay again". "Check again" finds the order |
| The answer with the payment page gets lost | A message. Pressing again leads to one payment page, not two |
| Medusa is away during the checkout | Each step says so and keeps the basket. It goes on when Medusa is back |
| Medusa is away when somebody changes a basket that may be paid | Nothing changes until Medusa can say whether it was paid |
| The answer to an added product gets lost | **Was a fault, repaired:** the page asked to press again, and the product went in twice |
| The way back from paying opens in another browser | The order is made. **Was a fault, repaired:** the page there said after 15 minutes that no order had been made |
| Two customers pay for the last piece at once | One gets the order. The other is told at once that the goods are gone, not to pay again, and which payment reference to send us. Pressing Pay again doesn't open the payment page any more. **Their money must still be given back by hand** in Paystack, because Medusa keeps no record that they paid (28 December, local Medusa at its January release); Medusa's alarm names such payments after 20 to 35 minutes (the alarm: read in its code, not tried here). What Medusa has to do: M19 in [the requests](../plan/REQUESTS-TO-TEAMS.md) |
| The customer changes their mind at the payment | The page of the unfinished payment says that the goods are still in the basket, and leads there. **Was missing, added 31 December** |
| Somebody presses + at the last piece | The shop says how many can be ordered now, also over the quick view. **Was silent, repaired 31 December** |
| Medusa's program dies in the middle of making the order (by hand, eight times at different moments) | One payment and one paid order each time. In three of the eight, stopped 0.09 seconds after the customer came back, the order took about two minutes, and **an unpaid second order stayed behind:** [known issues](../plan/KNOWN-ISSUES.md#faults-and-gaps) |

**Not tried:** Redis or the database dying under Medusa; the real three servers; the Bridge or ERPNext being away while orders arrive; AccessLobby's real service being away (Pretend: tried).

## A market of several sellers, and a store that a business opened

Own machine, 28 December 2026, `dashboard/tests/everything/walk.test.ts` ([how to run it](../engineering/TESTING.md#everything-switched-on-together)), with every new part switched on together. Everything is done on the pages that people have. The walk passed on `main` at `af32dad`, with CETECH Medusa's own code for divided and signed payments ([their pull request 113](https://github.com/WB-DevWorld/CETECH_Medusa/pull/113), `cbe6734`, not merged there yet). **On no server, and never with the real Paystack.**

| Step | Tried | Not tried |
|---|---|---|
| A business opens a store | The platform writes the plans. Then invitation, name, for one seller or as a marketplace, plan, account with a fresh password, delivery, first publish, and a customer sees it | |
| A seller joins | Invitation, details, terms, approval, account with a fresh password, a way of delivery with its price | |
| Offers | Written with a picture on a phone's screen, approved, found by search | Many products |
| Buying | Goods of two sellers in one basket, a delivery from each, one payment, divided | |
| Sending | Each seller sees and sends only their own part, and the customer follows both | A real delivery service |
| Return, dispute, rating | One piece sent back and paid back; a dispute that ends with the seller's offer; a rating that staff show | Pictures as evidence. An open dispute that staff decide (`backend/tests` does) |
| The sellers' money | Paid out after the days to return, prepared by one person and approved by another. All balances, and the comparison with Paystack | A real transfer |
| A store of one business | Its owner adds a product and puts it on sale. Then the same way from the search to a refund of a part | |

## Shops kept apart

| Tried | Not tried |
|---|---|
| Own machine: two shops with their own keys on one Medusa. Neither shows, finds or sells the other's product, takes the other's signed cookies, or opens its order link. Pretend: accounts, addresses, reviews and staff's roles of several shops ([more](../architecture/CUSTOMERS-ACROSS-SHOPS.md)) | Two brands on the hosted staging server: its seven shops share one key and one catalogue, so they prove nothing about this |

## The other journeys

| Journey | State |
|---|---|
| Manual Mobile Money ([how it works](../architecture/MOBILE-MONEY-BY-HAND.md)) | **Off in every shop.** Own machine, 26 December: confirmed, rejected, time over; every answer lost once (one order, and nobody is asked to pay again); Medusa away; two people and the last piece (one order, and the other hears it before sending money); a signed-in customer's account. **Was a fault, repaired:** the page said that an order was being prepared after staff had stopped and refunded it. Two findings about staff's side went to Medusa's team in private. Not tried: real money, staging, a real phone, a screen reader |
| A new brand sets up its shop | Tried once with a real Medusa on one machine, 25 December ([how](../architecture/BRANDS-AND-STAFF.md)). Not on a server, and without real staff sign-in |
| Wholesale | Own machine: an approved business gets its prices. Not tried: asking for approval with the real ERPNext. Quotations and credit: not here |
| Product from the PIM to the shop, and stock back | Tried on a practice system on 26 December, with buying and receiving before it: [the whole life of a product](WHOLE-CYCLE.md) |
| Packing, sending, collecting | Packed, sent and delivered: tried [there](WHOLE-CYCLE.md) too. Collecting: not tried |
| Customer support | WhatsApp and email links only |
| Referrals and rewards, physical shops and tills | Not tried by us |

## Trying them again

- `pnpm test:real` runs everything marked "own machine" ([settings](../engineering/TESTING.md)). It runs on GitHub with every change to the code.
- Staging is walked by hand after a release. It ends before Pay, so no order is made.
