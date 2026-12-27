# The whole life of a product: what works, who owns it, and what is not proven

One product, from a customer who asks for it to the parcel and back, through every system. The owner asked for this on 26 December 2026. Shopping journeys inside the shop alone are in [JOURNEYS.md](JOURNEYS.md).

**Answer on 26 December 2026:** the systems can carry one simple product through the whole cycle. We did it on a practice system with their real code, with staff steps pressed by a script. The first step, a customer's request that becomes a purchase by itself, was walked too; it is on in one test shop on staging, and off in every other. **Nothing here proves staging or production.** Staging holds everything the walk needs since 26 December, and the walk there is planned with the ERPNext team for Sunday 27 December, 16:00 UTC, the first sale first. Production runs older versions.

## The words used here

| Word | Means |
|---|---|
| **Walked** | Our test went through it, on real code of every system, and looked at the result |
| **Built** | The code is there. We read it, and did not walk it |
| **Missing** | We found no code for it |

"Walked" was with the real code of every system and a pretend Paystack. It was repeated after each change of the other teams. The last time, on 27 December at 09:46 UTC, all twelve parts passed with ERPNext 16.60, PIM 0.43.0 (`d0db1d8`), Bridge 0.37.0 (`3e5e8ef`), CETECH Medusa `80c54d5` and this shop (`78eb1a1`), and by 09:50 UTC the three walks of customers' requests. By the ERPNext team's word, this PIM and Bridge are its candidate for production.

## Stage by stage

| Stage | Owner | State | What we saw, or what is missing |
|---|---|---|---|
| A customer asks for a product the shop doesn't have | This shop | **Walked** | One customer asked in the shop and staff wrote down another who called. The product was bought and published, and each got one email. Off in every shop ([how it works](../architecture/ASKED-FOR.md)). Until it is on: WhatsApp and email |
| The request becomes a purchase | This shop, the Bridge, ERPNext | **Walked** | The dashboard [sends each wish as a line without names](../architecture/ASKED-FOR.md#sent-to-erpnext-by-itself), and ERPNext puts it on a draft Material Request that a buyer submits. Walked from two customers' wish to the day ERPNext heard that they were told, with a third who asked after the order and then left, and with one colour of a glove. Four broken pieces of 144 don't stop it: the shop serves its customers from the rest and says that it is finished (the Bridge's part is its pull request 150). When none came, a person in ERPNext finishes the line. Off until a shop has a login. Until then staff make the Material Request and note its number |
| Buying: request for quotation, offers, order | ERPNext | **Walked** | One request, two suppliers, the cheaper offer, a purchase order that names the request |
| Item code before buying | PIM | **Walked** | The PIM gives the code at the first save, shows the first product instead of making a second one of the same name, and refuses a new code |
| Receiving in parts, with inspection | ERPNext | **Walked** | Uninspected goods refused. 96 good and 4 broken kept apart, the rest came later |
| Freight, cost and price | ERPNext, PIM | **Walked** | Freight moved the cost to 11.00 and the price to 17.16 by itself |
| Till, before the web words are ready | ERPNext | **Walked in part** | The item is found with its price and stock. No sale at a till was made |
| Words, pictures, approval | PIM | **Walked in part** | An editor writes, a second person checks, a third approves. Not in the shop before. The AI steps were not run: they need a key |
| Words for another country and language | PIM, Bridge, this shop | **Walked in part** | French title for Togo beside English for Ghana. The shop sells nothing in Togo, so its page there shows no price and no description |
| Publishing, stock and quantity prices | Bridge, Medusa | **Walked** | 140 on the shelf, 2 kept back, 138 on offer. Three price steps |
| Finding it | This shop | **Walked** | By its words, by its code, and by the number under the bars on its box (typed into Medusa by the test) |
| Where wholesale begins | ERPNext, this shop | **Walked** | The last price in ERPNext ends at 30. The shop shows "31 or more", which leads to asking for a price. The price step before must have an end too: one without an end holds again from 31, and then no wholesale begins. ERPNext sends this behind a switch, off. Asking for a price is off in every shop |
| A product that is collected only, or needs a question first | Bridge, this shop | **Walked** | Staff write down the wish, and the shop follows: only picking up is offered up to the payment page, or the product can't be bought online, or all is as usual again ([how](../architecture/DELIVERY-CHOICES.md#a-product-that-is-not-delivered)). A wish can be for one shop of several on the same Medusa: the other shop stays as it was |
| Buying and paying | This shop, Medusa | **Walked** | A guest bought six. Paystack told of the payment three times: one order |
| The order in the books | Bridge | **Walked** | One draft Sales Order for what was paid, and a draft payment. A person submits them |
| Packing, sending, delivered | ERPNext, Medusa | **Walked in part** | Packed goes back to the shop by itself, with the Bridge's switch "Tell the Store When an Order Is Delivered". "Sent" and "delivered" were pressed in Medusa. They belong to another switch, "Tell the Store When an Order Ships and Arrives", which is off, and Medusa's main version refuses its message |
| The customer follows it | This shop | **Walked** | The private page said "Paid", later "Delivered" |
| Collecting in a shop | ERPNext, Medusa, this shop | **Walked in part** | Staff press "Ready to Collect" in ERPNext, and the customer's order page says "Ready to collect" and until when the goods are kept. All behind switches, off. Two things are missing. Medusa's main version refuses the Bridge's message that the goods were taken, so our test pressed that in Medusa. And **the email that calls the customer is built, but nothing sets it off yet**: Medusa's notice for it comes after the opening ([how](../architecture/ORDER-EMAILS.md#ready-to-collect)). Our test signed that notice itself. Until then they see it on the page, or staff tell them |
| One basket, two companies | This shop, Medusa, Bridge | **Walked** | Goods of Consolidated Businesses and CETECH Ghana, one payment: an order in each company's books, together what was paid. A person divides the payment. Not walked: a company that sells another's goods, where the Bridge had [a fault](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/143): repaired on its main, on no server yet |
| One product, two versions | PIM, Bridge, this shop | **Walked** | A glove in two colours, each with its own code, price and stock. The colour that is sold out can't be bought, and the books get the colour that was chosen |
| Cancelled after paying | This shop, Medusa, ERPNext | **Walked** | Staff cancel in Medusa: the money is given back there, the piece is on offer again, and a person in ERPNext is told while the order is still a draft. **Was a fault, repaired:** the customer's page didn't say that the order was cancelled, and showed a total of 0.00 |
| An account after a guest's order | This shop, Medusa | **Built** | On both sides, neither switched on, and never tried together. Medusa's half waits until after the opening ([how](../architecture/SIGN-IN.md)) |
| Return and refund | ERPNext, Medusa | **Walked in part** | A credit note, and the refund is shown to a person. A customer's own request for a return is off in every shop |
| Buying again when the shelf is low | ERPNext | **Walked** | One request by itself, not a second one |

## Agreed between the teams

The ERPNext, PIM and Bridge team answered on 26 December at 03:49 UTC ([CETECH-ERPNext issue 206](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/206)). Their pieces are on their staging since that day. By their record, "Ready to Collect" is switched on there, and several sellers and where wholesale begins are off. Customers' requests are on for our shop: one, described in words, went through on 26 December.

| What | Agreed | Next |
|---|---|---|
| A customer's request becomes a purchase | The shop sends each line to one address of the Bridge, without names, and asks there how it stands | Walked on 26 December |
| Where wholesale begins | `cetech_wholesale_from` on the variant; the last price step then comes without an end | Walked |
| Ready to collect | A person presses it in ERPNext. That makes the fulfilment at Medusa, with the last day as `cetech_collect_by`; it is marked delivered at the counter | Medusa's: let the Bridge's key say "delivered", and send `order.ready_to_collect`. Both built, for after the opening |
| Delivery of one product | `cetech_delivery_wish` on the product | Walked: one word for all shops of a Medusa, or a word by sales channel |
| A code for each company | `sku` in `cetech_sellers` | Theirs and Medusa's. The shop shows the shared code |

Two rules are the owner's to give, and that team has asked: whether broken goods are paid for, and whether a part return gives back a part of the delivery.

## Not proven

- Staging and production, real suppliers, real money, a real phone, and people instead of a script.
- Several sellers of the same product, more than one choice at once (size and colour), cartons, perishable or serial-numbered goods, a business customer, and a dollar order, **in one walk from end to end**. Parts of these have tests of their own.
- **Two offers for one product side by side**, each seller with a price of its own in the same shop. That can't work today: Medusa keeps one price for each variant and currency. Separate products for each seller can.
- A product turned away at any stage, and a system that is away in the middle. The ERPNext team's own checks have a shop that doesn't answer and the last piece, without our shop in front. In the shop itself: [when something goes wrong](JOURNEYS.md#when-something-goes-wrong).

## Walking it again

`tests/cycle/run.sh <folder>`, where the folder holds checkouts of `CETECH-ERPNext`, `cetech_pim`, `cetech_commerce_bridge` and `CETECH_Medusa`. It needs Docker. The first start takes about six minutes, the walk itself about three. It is not part of the checks on GitHub.

- `tests/cycle/books.py` does what staff do in ERPNext and the PIM. It refuses a site that isn't a test site.
- `tests/cycle/cycle.test.ts` is the customer, and calls it between the steps.
- `dashboard/tests/cycle/ask.test.ts` is the step before: customers ask, staff note it in the dashboard, and each gets one email when the shop has the product. Once with a Material Request made by hand, and once with the shop's login for ERPNext, where it goes by itself. `run.sh` runs it last.
- The practice system is the ERPNext team's own (`sites/journeys` in their repository). Their 64 checks passed on it too, on 26 December.
