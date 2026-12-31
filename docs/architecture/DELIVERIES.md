# Deliveries

How goods reach the customer: the ways of delivery that each seller offers, and the trips that the Delivery Engine makes with a part of an order. This page is also **the contract between our orders and the Delivery Engine**. The code is the area `delivery` of [the back end](BACK-END.md).

**State, 28 December 2026: built, switched off, on no server.** **VERIFIED** by `backend/tests/delivery.test.ts` and `backend/tests/engine.test.ts` with a stand-in, by `dashboard/tests/selling-ways.test.ts` for the sellers' page, and with [the real programs](#what-was-tried-with-the-real-programs) on a computer of our own. No order was ever sent to a running Delivery Engine. Its central service, Delivery HQ, runs on no server yet.

## Who knows what

| Fact | Kept by |
|---|---|
| The ways of delivery a seller offers, their regions and prices | `delivery`. Medusa gets a copy, shows it and charges it by itself |
| What the customer paid for delivery | Medusa's order, and so the [part](ORDER-PARTS.md). A later price never changes it |
| Which goods left, arrived or came back | `parts`, and Medusa through it. `delivery` only tells `parts` |
| Where a trip is, and when that was | Delivery HQ. We keep its last word and the time it names |
| Where a seller's goods are fetched | Delivery HQ, as the origin of the product. The stock place in Medusa is only there so that Medusa can offer a delivery, and its address is never the seller's |
| The customer's name, phone and address | Medusa. They are never kept here |

**Our own companies' deliveries stay with ERPNext,** which tells Medusa already. The Delivery Engine can't be chosen for a business that has a company in ERPNext, so nothing is booked twice.

**Selling never waits for this area.** While the back end or the Delivery Engine is away, Medusa offers and charges what it has.

## The ways of delivery that a seller offers

One row for each way (`dlo_`): name, description, kind, country, regions, price, hour, days, and whether it is on. The engine makes it in Medusa as a delivery choice on the seller's own shipping profile, so it carries only that seller's goods, in a zone of its own, so one seller's regions never touch another's. It waits until the store has its stock place and the seller its first goods there.

- **Where it is set:** the owner of a shop that its business opened itself uses the page [Deliveries](OPENING-A-STORE.md#in-the-dashboard). It writes everything about one way each time, so of two owners at the same moment the later one counts. A seller in somebody else's store uses the tab **Delivery** of their place at `/selling` (`dashboard/src/selling-ways.ts`, `components/selling-ways.tsx`), with the same form. `offers.see` shows it and `offers.edit` changes it, and the place comes from the back end's answer about the person, never from the page. The countries are those where people may pay in that store, each with its own money. The tab is there when the dashboard's `BACKEND_PARTS` names `sellers` and `delivery`.
- **Without one, nobody can pay** for that seller's goods, so the tab says so until one is switched on.
- **Kinds:** `pickup`, `standard`, `same-day`, `next-day`, `station` and `rider`. The end of the choice's code in Medusa says which, as the shop reads it (`src/lib/delivery.ts`).
- **Names carry meaning,** because an order keeps nothing but the name. A pickup begins with "Pick up". When the customer pays the rider, the name says "paid to the rider" and the price is 0. Anything else is refused.
- **Regions** are compared letter by letter by Medusa, so take the names from the shop's address form.
- **Free from an amount** works only in a store with one seller. Medusa counts the whole basket, so in a marketplace one seller's goods would make another's delivery free. When a store becomes a marketplace, the amount is taken away.
- **The hour and the days:** `before` is the hour to order by (`17:00`), only for `same-day` and `next-day`, and `off` the weekdays without delivery. The shop gets both in `metadata.cetech_delivery` of the choice, as it [reads them from CETECH's Medusa](DELIVERY-CHOICES.md). The hour is counted from the order, on the clock of the country that the store sends from. Same-day delivery goes away after its hour only while a next-day choice stands beside it.
- **Whose choice it is** stands in `metadata.core.place`, the same id as on the offer. The shop needs it, because Medusa lists the choices of every seller of the store and never tells the shop a product's shipping profile. A choice without it belongs to the store's own goods.

## A trip with the Delivery Engine

The store decides for each seller place whether the Delivery Engine carries its goods, by naming the store's channel there. Without that the seller sends the goods and says so by hand. Then an arrival is only the seller's word. Where a trip here says `delivered`, it is the carrier's, with its time.

A **trip** (`dlv_`) is one booking of a part's goods. **Its id is the order number that Delivery HQ gets.** Goods that go out a second time get a new trip, so a late "delivered" of the first can't begin the days until the seller is paid.

1. A part is paid. We ask `parts` what is left and Medusa where it goes, and ask HQ for a price.
2. We keep the price, and accept it in a second step. If the answer is lost, the same question gives the same booking.
3. HQ may split the goods into **groups**, one for each place they leave from. Each group becomes one parcel.
4. In every round we ask HQ how each trip is, because it tells nobody by itself.

| HQ says | We do |
|---|---|
| `packed`, `ready_for_collection` | Show it |
| `handed_to_courier`, `out_for_delivery`, `failed_attempt` | Tell `parts` that these goods were sent, once |
| `delivered`, `collected` | The same if it wasn't said yet, then that they arrived, at HQ's time |
| `returned_to_origin` | Tell `parts` that they came back. A person books a new trip |
| `cancelled` | The group is over. If the carrier had the goods already, a person has to look |
| Something else after the end | Nothing changes, and a person has to look. We go on asking for a week |

- **HQ is away:** the booking is tried again for about a day and a half, and following goes on in the next round. Nobody guesses.
- **HQ says no,** or can't give a price for every line: the trip says why in plain words under `trouble`. A person puts it right and presses "again".
- **The price differs** from what the customer paid: the trip goes on, and `differs` says so. The customer is never asked for more.
- **The part is cancelled:** its trips are called off, unless the carrier has the goods. When only some of it is cancelled, a person calls the trip off and books the rest.

## The contract with Delivery HQ

HQ's own description is the contract, version 0.2: `hq/contract/delivery-hq-v1.openapi.json` in the Delivery Engine's repository. We use this of it:

| Call | Key | For |
|---|---|---|
| `POST /quotes` | shop | A price for the goods of one trip |
| `POST /quotes/{id}/confirm` | shop, signed | Booking it under the trip's id |
| `GET /records/{channel}/{trip}` | bridge | What became of it. Also right after calling it off, so that the page never waits for the next round |
| `POST /records/{id}/events` | bridge, signed | Only `cancelled`, for goods that didn't leave |

**What HQ gets from us:** the channel, the currency, country, region and town, the line's number, product code and pieces, whether the customer collects, and what was paid for delivery. **It gets no name, phone, street, email or price of goods.** Its present version throws the receiver away, so a rider can't be booked with it yet. When HQ keeps the receiver, it gets the name, phone and address of that one trip and nothing about other parts.

**The product code** is the SKU in Medusa. For an outside seller's goods that is the id of the offer's version (`ver_`). HQ must know the product under it, with its weight and origin.

What is missing on HQ's side is D4 to D10 in [our requests](../plan/REQUESTS-TO-TEAMS.md#6-delivery-engine-and-delivery-hq).

## Asking it

For the dashboard's server, with `BACKEND_KEY`: `POST /delivery/options`, `options/save`, `carriers`, `carriers/set`, `trips`, `trips/book`, `trips/again`, `trips/cancel`, `history` and `history/taken` (shapes in `backend/src/delivery/delivery.controller.ts`). `at` names the store or the seller's place, as for [parts](ORDER-PARTS.md#asking-it), and the registry's rights decide: `offers.see` and `offers.edit` for ways of delivery, `orders.see` and `orders.send` for trips, and the store's `sellers.decide` for who carries the goods. Trips and who carries the goods have [pages](ORDER-PARTS.md#goods-that-the-delivery-engine-carries); the ways of delivery have [one for shops that their business opened and one for sellers](#the-ways-of-delivery-that-a-seller-offers).

**Switched on** by `DELIVERY_SECONDS` with HQ's address and two keys with their secrets (`backend/.env.example`). Offering ways of delivery needs none of them. **Go back** by emptying `DELIVERY_SECONDS`: nothing new is booked and nothing is followed. Trips that are open go on at the carrier, so finish them by hand in the orders.

## What was tried with the real programs

28 December 2026, all on one computer of our own, with made-up sellers and goods.

| Tried | Seen |
|---|---|
| The tests of trips against Delivery HQ's own code (`HQ_TRIAL_URL`), kept in memory instead of its database | All passed: booked once after a lost answer, two groups, sent, arrived, came back, called off, and a late "delivered" that changed nothing |
| The tests of the engine against Medusa 2.24.3 (`MEDUSA_TRIAL_URL`, `MEDUSA_TRIAL_KEY`) | Passed after one repair: Medusa takes new words for a delivery choice's type without an error and keeps the old ones. They have an address of their own |
| Baskets with an address in the region, in another one, and with the region in small letters | Offered only in the region, and only when written exactly the same |
| A price of 0 from an amount on | Counted over the whole basket |
| A choice that is switched off | Not offered to the basket |

HQ's code was started by a small program of ours, not as the WordPress plugin it is. Its database and its keys page weren't tried.
