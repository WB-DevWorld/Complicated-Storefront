# Each seller's part of an order

A customer pays once, also for goods of several sellers. The area `parts` of [the back end](BACK-END.md) says which goods, delivery, returns and refunds of that order are whose. A single-brand store works the same way: its orders have one part.

**State, 28 December 2026: built, switched off, on no server.** **VERIFIED** by `backend/tests/parts.test.ts` with made-up orders, and once by hand on a real Medusa 2.24.3 of our own with a pretend Paystack ([what we tried](#what-was-tried-on-a-real-medusa)). Never tried with an account at Paystack, not even a test one. One thing is missing in the code before a marketplace can sell: a change in Medusa's payment module (M15 in [our requests](../plan/REQUESTS-TO-TEAMS.md)).

## Who knows what

| Fact | Kept by |
|---|---|
| The order, its payment, and that goods or money really moved | Medusa. We read the order again after every wish of our own, and believe only that |
| Whose each line, delivery, parcel, return and refund is | `parts` |
| What a sale costs a seller, and who got what | [`ledger`](SELLER-LEDGER.md). `parts` tells it, and is never asked back |
| Who sells in which store, and on which terms | `registry` |
| The customer's name, phone and address | Medusa. They are asked for when somebody opens a part that is paid and not closed, and never kept here |

**Whose a line is** comes from our own link to Medusa's product version, and a delivery's from the seller's shipping profile. It never comes from the browser. When a link is missing, no part is made, the order stands under `troubles`, and it is tried again until somebody has put it right.

**The parts add up to the order,** to the last pesewa. Medusa rounds only the whole order, so each line is rounded down and the units that are left go to the lines that lost most.

## From paid to closed

| State of a part | Means |
|---|---|
| `waiting` | The order isn't paid in full |
| `ready` | Paid, and something is left to send |
| `sent`, `delivered` | All of it. Worked out from the parcels each time, so a parcel that comes back takes the part back too |
| `closed` | The days for returns are over, no return or dispute is open, and no refund is on its way |
| `cancelled` | Nothing was sent and everything was paid back |

- **Sending.** A part may go in several parcels. Medusa says "delivered" for a whole order when one seller's parcel arrived, so its word for the order is never used.
- **A parcel that came back** can't be undone in Medusa. The same parcel goes out once more, less what was cancelled meanwhile.
- **Returns.** Asked, agreed or refused with a reason, received. From the asking on, the ledger hears that the money must wait. The price goes back when the goods are there.
- **Refunds.** For pieces, or an amount as goodwill. Never more than is left, and one that is on its way counts already. Our number is Medusa's key, so Paystack is asked once however often we ask. All refunds of a part together hold exactly its tax. From the asking until Medusa has done or refused it, the ledger hears that the part's money must wait.
- **Who may pay back.** A seller, as long as their part isn't closed and their balance in the ledger covers it. What Paystack gave them with the payment isn't in the balance: they may pay that back and owe it, as the ledger's rule `recover` means. Otherwise the store does it, and the seller reads so. The store and the platform always may, and so may a dispute's decision.
- **Cancelling** pays back what can't be sent, and the delivery when nothing of the part was sent. The goods are free on the shelf again.
- **Paid back by hand in Medusa.** With one seller it is that seller's. With several it stands under `troubles` until a person says whose it is.
- **Days for returns:** 14 after delivery. A store can set another number, which counts for new orders.

Who says that a parcel arrived also begins the time until a payout. A seller's own word is weak evidence for that. The area [`delivery`](DELIVERIES.md) says it from the carrier's proof, where the Delivery Engine carries the goods.

## How a payment is divided

1. **A store with one seller never asks us.** Its receiving account and the platform's fee stand in the sales channel in Medusa ([`core`](BACK-END.md#how-something-is-made-in-medusa)), [signed by us](OPENING-A-STORE.md#who-gets-the-money-is-signed). So it sells while the back end is away.
2. **In a marketplace Medusa asks once,** when a payment begins: `POST /medusa/quotes` with the basket as Medusa has it. It waits two seconds.
3. We find each line's seller, ask the ledger for the shares, keep the answer, and give back `reference`, `shares` and `bearer`. The reference is `core-` and a new UUID, and Paystack's name for the payment.
4. **Without a good answer no payment begins,** and the basket stays. Nobody guesses. The same when a seller has paused, or has no account or no terms.
5. **The platform's fee is the store's plan.** Its percentage counts on every part, and its fixed amount once for each payment, shared over the parts by their size.
6. When the order comes, its payment's reference finds that division again. Terms that changed meanwhile don't touch it. If the basket isn't the same, a person looks at it.

The shares never go to the shopper's browser. A payment session's data does, so Medusa keeps them inside its own process.

**Open:** what Paystack does when a share is smaller than its fee, who bears the refund of a divided payment, and whether a share may wait until delivery. Until they are answered, divided payments are for test keys only, and the ledger refuses real ones.

### Whose account, and which fee

Read afresh for each payment (`backend/src/parts/accounts.ts`), from [receiving accounts](RECEIVING-ACCOUNTS.md) and [plans](PLANS.md):

| What is found | What happens |
|---|---|
| A place without an account that counts now, or with one that waits for a look or was stopped | Its goods can't be paid for. When it is the store's own place, nothing in the store can |
| An account for another currency, or one made with a test key when the payment is real (or the other way round) | The same as none |
| A store without a plan | Nobody can pay there, because nobody agreed what the platform takes |
| `main`, the platform's own account | That share stays there and isn't divided off. When it is the store's account, the platform takes no fee. It counts for tests and for real money |

An order that nobody divided, as in a store with one seller, is booked with the plan that counted when it was placed.

## Asking it

For the dashboard's server, with `BACKEND_KEY`: `POST /parts/list`, `one`, `troubles`, `send`, `arrived`, `came-back`, `returns/ask`, `returns/decide`, `returns/received`, `refund`, `cancel`, `claim` and `return-days` (shapes in `backend/src/parts/parts.controller.ts`). The dashboard names the person, and `at` says where: a store, for its owner's people, or a seller's place. What they may do there is decided here, by the [rights](BACK-END.md#who-may-do-what) `orders.see`, `orders.send`, `orders.refund` (also cancelling and returns) and `orders.rules` (days for returns). A part of somebody else is answered 404.

`key` in `send`, `refund`, `cancel` and `returns/ask` is a form's own number, a UUID. The same one asked again for the same part gives the first answer and does nothing; with something else in the form it is refused with 409. It is kept for 30 days.

For the shop's server, which has checked who the customer is: `POST /parts/customer/look` shows one order's parts as its customer sees them, and `customer/return` asks for a return, with how the goods are and the customer's own words. The words are emptied 180 days after the return ended. The shop doesn't ask them yet.

For other areas: `Parts` has the same functions, `part`, `ofOrder`, `boughtBy`, `emailOf`, `hold` and `settle` for disputes, and `sold` and `completeUntil` for reports. The event `partChanged` names a part in which something is new.

**Switched on** by `PARTS_SECONDS`, the seconds between two rounds, such as 300. Then it also takes the orders from before. `QUOTE_KEY` opens the door for Medusa's payment module and nothing else.

## The pages

They are part of [the pages for the people of a business](BACK-END.md#who-may-do-what), not of the dashboard itself, because most who come are no staff there. The back end decides everything; the dashboard's server only says who asks (`dashboard/src/sold.ts`). **VERIFIED** by `dashboard/tests/sold.test.ts`: one order of two sellers in a real browser, with a stand-in for Medusa.

| Page | For whom | What is on it |
|---|---|---|
| `/business/<place>/orders` | Those who sell there | Their parts, by state, with what has to be sent first, and finding one by the order's number |
| `/business/<store>/orders` | The store's people | The same for every seller. Above it the orders that need a person, money that was paid back in Medusa and whose it was, and the days for returns |
| The same and a part's id | Both | What to do now, the goods, where they go, a packing slip to print, and the forms for sending, arriving, coming back, returns, paying back and cancelling |

- **Everybody sees and presses only what their rights allow.** With `orders.see` alone there is nothing to press. Another seller's part, and the store's page for a seller, are answered as if they didn't exist.
- **A seller sees of the customer** the name, company, phone and address of the delivery, and no email, nothing about other sellers' goods, and not what the whole order cost. It shows only while goods may be on their way, there or back. It is asked from Medusa each time, so it is missing while Medusa is away.
- **Pressing again never sends or pays twice.** The form makes a number for each thing that is done and keeps it while no answer came. The back end does the same number once.
- **Goods that the customer picks up** have the words for it: "Ready to collect" in place of sending. The way of delivery's name begins with "Pick up".
- **"Being written down"** shows until Medusa has it. The page looks again by itself.
- **Who did it** comes into the store's history in the dashboard, with the person's name and the order's number, and nothing about the customer.

**Switched on** by the word `parts` in the dashboard's `BACKEND_PARTS`, beside `registry`, once `PARTS_SECONDS` is set on the back end. **Go back** by taking the word out: the pages are gone, and nothing is lost.

### Goods that the Delivery Engine carries

With the word `delivery` as well (once `DELIVERY_SECONDS` is set on the back end), the same pages show [its trips](DELIVERIES.md) (`dashboard/src/trips.ts`). **VERIFIED** by `dashboard/tests/trips.test.ts` in a real browser, with stand-ins for Medusa and the Delivery Engine. Never tried with the real Delivery Engine.

- **On an order:** each trip, what the carrier says of each load, what is wrong in words, and the buttons "Try again", "Call it off" (while something hasn't been fetched) and "Book it" (when goods are on no trip). They need `orders.send`.
- **On the store's list of orders:** the deliveries that need a person, and for those with `sellers.decide` whose goods the Delivery Engine carries. A seller for whom nothing is chosen sends the goods themselves, as before.
- **Nothing goes out twice:** goods on an open trip aren't offered for sending by hand. Whoever wants to send them alone calls the trip off first.
- **The carrier says that a parcel arrived or came back,** so there is no button for it, unless its trip is in trouble.
- Without the word `delivery` the pages know nothing of trips, and would offer goods that a carrier takes. So give the dashboard the word **before** the first seller's goods are carried.

## What was tried on a real Medusa

28 December 2026, Medusa 2.24.3 with the CETECH shop's own payment module, changed as we ask for in M15. Paystack was a small program that writes down what it gets. The two sellers and all goods were made up.

| Tried | Seen |
|---|---|
| One basket of two sellers, GHS 184.48 | One payment. Shares of 121.65, 51.37 and 10.32 for the store. 1.14 stayed with the platform. The order gave two parts with those very shares |
| The division in the shopper's browser | Not there, neither in the payment nor in the basket. One that the browser sent was thrown away |
| Two of three pieces sent and delivered, 12.50 paid back, the last piece and the other seller's goods cancelled | Three refunds at Paystack, one for each. The goods were free on the shelf |
| Our back end away, too slow, or answering nonsense | No payment began, nothing reached Paystack, the basket stayed. A later try worked |
| A store with one seller while the back end was away | Sold, with its one share, and we weren't asked |
| A shop that isn't on the platform | Its payments are as before |
