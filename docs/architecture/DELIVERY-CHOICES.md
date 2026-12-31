# Delivery choices at checkout

Medusa sets the choices, their prices and where each is offered. The shop only shows them and leaves some out. The rules are in `src/lib/delivery.ts`.

## Two ways to pay

The owner decided on 24 December 2026 that both are possible and that an admin sets them for each shop.

| Way | In the record | What the customer sees |
|---|---|---|
| The agreed fee, with the order | `"order"` | The price, or "Free" when Medusa's price is 0 |
| The rider, directly | `"rider"` | "Paid to the rider (not in the total)", never "Free" or a price of 0 |

```json
"delivery": { "ways": ["order", "rider"], "riderRegions": ["Greater Accra"], "mixedBy": "cb", "days": ["mon", "tue", "wed", "thu", "fri", "sat"], "closed": ["2027-01-01"] }
```

- The platform owner sets `ways` and `riderRegions` in the dashboard, under Countries and payment. A server follows that only for shops in `SETTINGS_MAY_SELL`; the rest keep their file's. `mixedBy`, `days`, `closed` and `fromMedusa` are only in the file.
- `ways` needs at least one. Left out, both are on, and Medusa decides what there is. Picking up is always offered.
- `riderRegions` can only make Medusa's own area smaller. Medusa offers the rider in Greater Accra only, so **another region must be switched on in Medusa too**. It counts for nothing while `"rider"` is off. Left out, the product page doesn't mention the rider, because no region is known there.
- With `"order"` off, a customer outside those regions can only pick up.
- A choice that is switched off, or no longer fits the basket or the address, is refused when it is chosen, on the payment step and again as the payment starts. The customer then chooses again.

**State:** built, and tested with whole orders on Medusa's branch for it (CETECH_Medusa pull request 79) and pretend payments. Medusa has it on no server yet. Until then nothing changes for customers, because Medusa doesn't offer it.

## How the shop knows

- **At the choice:** Medusa's `type.code` ends in `-delivery-rider`.
- **On a basket or an order:** only the name of the choice is left. Medusa's guide promises the words "paid to the rider" in it, with an amount of 0. **If somebody changes that name in Medusa, orders would say "GHS 0.00".**

## What each choice says

`shortFor` in `src/lib/delivery.ts` gives every page the same words: a short name, the one thing to know now, and the rest behind a tap. The words come from Medusa, and only what is certain is made shorter.

| Part | Rule | Otherwise |
|---|---|---|
| The seller | Left out when the page says who sells and there is one: "from Seller Ltd", "at the Seller Ltd store" | Medusa's full name. With several sellers it says who sends |
| Next day | "Next working day in Greater Accra", because Medusa's description says "the next working day" | "Next-day delivery in Greater Accra" |
| Same day, rider | "Same day in …", "By rider in …", when the name says exactly a day, a region and nothing more | Medusa's name |
| The hour | In sight, with what happens after it: "Pay before 5:00 PM, or it goes one working day later." From `cetech_delivery` when Medusa sends it, else from the description. A free delivery has its own hour | If one hour can't be read for certain, Medusa's whole description stays in sight |
| By bus, rider, picking up | In sight: the station's own fare, that the price comes later, that we confirm first | Nothing beside the name |

- We never say "tomorrow". Medusa counts working days, so we name the day.
- `delivery.days` puts "We deliver Monday to Saturday." in sight under the choices on the product page and in the basket, and above them at the checkout. Only near the shop, and not when everything is picked up. The owner decided CETECH's days on 25 December 2026.
- Medusa's own facts go first, in `metadata.cetech_delivery` of each choice: `closed_weekdays` (such as `["sunday"]`) before `delivery.days`, `counted_from` (`payment` or `order`) before the verb in its sentence, and `timezone`. Its staging sends them since 25 December 2026, and its production doesn't yet.
- A day without delivery follows in the same line, from a week before until it is over: "No deliveries on Friday 1 January." The dates come from Medusa (`cetech_delivery.closed`, each a date or `{ date, name }`), once it sends them, and from `delivery.closed` in the server's file. A Sunday isn't named when Sundays have no delivery anyway. No order is refused on such a day.
- **Buying is never tied to an hour, a weekday or a holiday** (the owner, 26 December 2026). Those change only which choices stand there and the day that is promised. Don't add a check that refuses an order.
- **Same-day delivery isn't offered when it can't be kept** (`keptNow`): after its hour, and on a day without delivery. It goes away only while a delivery on the next working day stands beside it, so a choice always remains. Somebody who chose it before the hour and pays after it is asked to choose again. The product page and the basket still show its price, with "Too late for today." Once the customer is on Paystack's page we can't stop a late payment: the order then goes the next working day, as Medusa's description says.
- **The next working day is named before the payment** ("Pay before 5:00 PM and it arrives on Monday 28 December."), on the product page, in the basket, beside the choice and at the payment. We count as ERPNext does for the Delivery Date of the order (the Bridge's `medusa/promise.py`): a day after the payment, two days after 5:00 pm, and from there the first day with a delivery. Somebody whose page stayed open past the hour gets the new day to read before the payment starts (`day` in the form, `e_day`). **The two agree only while both know the same holidays.** Medusa is building the same rule on its side (CETECH_Medusa pull request 97): same-day leaves its list, and `day_if_paid_now` says the day. Ours gives the same days and changes nothing in a list that is already right, so the two can stand together. `tests/unit/arrives.test.ts` holds the cases, and `tests/web/any-hour.test.ts` orders late in the evening, on a Sunday and on a holiday.
- A company's own hours and days need no change here: Medusa puts them in `cetech_delivery` on that company's choices, and a basket gets only the choices of the company that sends it. Only the French conditions and the shop's own `delivery.closed` are the same for every company.
- **The hour goes by the clock where the goods are** (`clockOf` in `src/lib/delivery.ts`, `src/lib/arrives.ts`), by the days of delivery (Medusa's, else `delivery.days`) and by the dates without delivery. A page that stays open goes on by the server's time and the time that has passed since. The visitor's own clock, which may be wrong, can only make the sentence more careful, for a phone that slept or a kept copy: it never brings back "today". Without scripts the page shows what was true when it was made.

| When | Same day | Next day |
|---|---|---|
| Before the hour | "Pay before 3:00 PM to get it today.", but only when the days of delivery are known. Else the rule: "Pay before 3:00 PM, or it goes the next working day." | "Pay before 5:00 PM and it arrives on Tuesday 29 December.", when the days are known and Medusa's words say "the next working day". Else the rule. "Pay now and it arrives on Monday 28 December." when the hour makes no difference, as on a Saturday |
| After the hour | "Too late for today.", and "it goes the next working day" where no other choice stands beside it | "Pay now and it arrives on Wednesday 30 December." |
| On a day without delivery | "No delivery today.", in the same way | As above |

- The time zone comes from `cetech_delivery.timezone`, else from the country in `medusa.shipsFrom` if it has only one. Without either the rule stays.
- Delivery on the same day as staff promise it (`signals.sameDay`) goes by the same clock, on the days they ticked. It never says "today" on a day or date without delivery.
- French finds the same hour in Medusa's English description. The French conditions are our own words and name hours and days too, so **a new hour or day in Medusa needs a change in `src/text/commerce.ts`**, until [Medusa's own French](#medusas-own-words-and-extra-days) is switched on.
- Orders and emails keep Medusa's full name. What is sent to Medusa is only the id.
- In the basket, one line says that there is one delivery price for everything, when the cheapest delivery with a price costs more than the goods.

### Medusa's own words and extra days

**State:** built and switched off everywhere. `"fromMedusa": true` under `delivery` in the server's file switches it on, and taking it out goes back. Medusa's staging sends these facts since 28 December 2026 (its release `c72c2a7`), and its production doesn't yet. The shop's reading was tried with staging's real answer (`tests/unit/medusa-delivery.test.ts`).

| In `cetech_delivery` | With the switch on | Without it |
|---|---|---|
| `short_name` (`en`, `fr`) | The name of the choice, where the page says who sells | Our own short name from Medusa's long one |
| `description_fr` | The French conditions, so a new hour or day needs no change here. When Medusa has a short name and no French, somebody changed the English by hand: then the English stands | Our own French words, which don't mention free delivery from an amount or a holiday |
| `open` | Single dates with delivery. They win over closed weekdays, `closed` and our `delivery.closed` | Not read, so we name a later day |
| `included` | Whether the minute of the hour still counts: "paid by 5:00" and "paid before 3:00" | It never counts, so we are one minute stricter |
| `arrives` | `next_working_day` names the day and `same_day` says where late orders go, whatever the sentence says | Only Medusa's usual sentence does that |

- `src/lib/delivery-facts.ts` takes the new facts off the answer while the switch is off. Nothing else asks for the switch.
- Picking up keeps our own words, because the customer must wait for our message.
- `day_if_paid_now` is not shown. The shop counts the day itself, because a page stays open and an answer is kept for some minutes, and the tests hold the two together.
- **Before switching it on for customers**, somebody who speaks French reads Medusa's sentences.

### The days of delivery

They are `delivery.days` and `delivery.closed`, for the line about the days and for the clock. Only the server's file sets them. Medusa's `closed_weekdays` goes before the first.

**Warning: the shop knows only the public holidays in that list,** until Medusa sends them too. On any other it still says "today". Put each holiday in the list before it comes, or say in the notice above every page that nothing is delivered that day. Opening hours don't count: an open store is no promise to deliver.

## The region is picked from a list

Medusa compares the region letter by letter. So an address in Ghana has a list of the 16 regions (`src/lib/regions.ts`), at checkout and among saved addresses. A saved address with another word has to be picked again; the shop doesn't guess. Other countries keep a box to type in.

## Places: what is agreed with the other teams

*Agreed on 31 December 2026, nothing built. The text that counts is [the final text in 13 points](https://github.com/WB-DevWorld/POII/issues/446#issuecomment-8266034892), agreed by the Delivery Engine, Medusa, ERPNext, Matlao and us. Below is what it means here.*

- **This shop asks for region, town and area before it shows a delivery price,** the same as the WooCommerce shops (the owner, 31 December 2026). The place is remembered on every other product and can always be changed. A place that isn't listed can be typed. Collecting asks for no place; a country other than Ghana asks for region and town. Today the shop shows the choices of the whole country first.
- **Words come first.** Country, region, town and area stand on the order as the customer saw them. Only a person who corrects the address changes them.
- **The ID beside them** is `cetech_place_id`, in the address's `metadata` in Medusa, from the open list [cetech-open-places](https://github.com/WB-DevWorld/cetech-open-places). It is never required, names the area, else the town, and is sent only when the customer chose the place from the list or exactly one place fits. Whoever changes the place changes or removes it in the same step. It decides no price, delivery choice or tax, and is erased with the address.
- **An own copy of the list,** with its release date and its attribution. No sale waits for another server. A position in it is the middle of a place, never a door.
- **The area goes first in `address_2`,** then `; `, then the rest. A bus station follows it with its label: `East Legon; Bus station: Circle; House 5`. Without an area the line begins with the label, as it does today. An area never holds `; `. No program reads the area or the ID out of this line.

**The order of the work, after the WooCommerce opening:**

1. The Delivery Engine team publishes the table of regions, the list of old IDs, and a column with the town above an area.
2. Medusa repairs the old ID that stays behind when staff correct an area. **Until then we send no ID to Medusa's live system.**
3. We build the choice of the place, and send the ID. Asking for the place doesn't need the ID, so it can come first.

What changes here then: `stationOf` and `withStation` in `src/lib/delivery.ts` read the station only at the start of the line. `addressOf` in `src/lib/medusa.ts` copies no `metadata`, so an ID is lost when a basket is copied or a station is chosen. Medusa leaves the ID out of a basket unless it is asked for (`fields=*shipping_address`). About 1,300 names stand more than once in one region, so the choice shows the district too.

The yes to the shared ID reached us through [the Matlao team](https://github.com/WB-DevWorld/POII/issues/446#issuecomment-8266311245): the owner said it on 31 December, with the work starting after the opening.

## Before the checkout

The product page and the basket show the same choices, with the same rules (`src/lib/delivery-ahead.ts`).

- **Product page:** those of the product's seller, at the prices for a small order.
- **Basket:** those the checkout will offer, at the prices for what is in it. A basket the checkout would send back shows none.
- Before there is an address, Medusa doesn't tell a basket of the rider. The basket then takes that one choice from what the product page knows. Its name says in which region it is.

## A delivery inside one region

Medusa offers "Next-day delivery in Greater Accra" to every address and doesn't check it. The shop leaves it out once the address is in another region, on the page and when a choice is sent. It reads the region from `cetech_delivery.area` when Medusa sends that, else from the name of a same-day or next-day choice (`onlyIn` in `src/lib/delivery.ts`). An address without a region still gets them.

## A product that is not delivered

The seller can say for one product that it goes another way than the shop's other goods. The Bridge sends it as `cetech_delivery_wish` on the product, once that is switched on for a shop. Without the field, or with a word we don't know, nothing changes.

| Word | What the shop does |
|---|---|
| `pick_up_only`, `not_delivered` | The product can be bought. Its page says that it isn't delivered, and shows only picking up. A basket that holds one can only be picked up, on the page and when a choice or a payment is sent, and the delivery step says why |
| `ask_first` | The product can't be bought online. Its page says "Please ask us before you order", like goods that need a question before they go abroad |

One word on a product counts for every shop that sells it from the same Medusa. A wish for one shop alone comes as an object by sales channel, `{"sc_...": "pick_up_only"}`, and a shop whose channel isn't in it has no wish. The shop reads both; the ERPNext team is building the second (CETECH-ERPNext issue 206). The rules are `sendTo` and `collected` in `src/lib/seller.ts`, and `collect` in `offeredFor`. Tested in `tests/web/rider.test.ts`, and from ERPNext to the payment page in [the walk of the whole cycle](../quality/WHOLE-CYCLE.md).

## Goods of two companies

*For companies of our own in one shop. Where other businesses sell too, each brings its own goods: [buying from several sellers](BUYING-FROM-SEVERAL-SELLERS.md).*

Each code starts with the selling company's short word, such as `cb-pickup`. When Medusa links two companies to a shop, it lists both companies' choices. The words under picking up are always the shop's own (`pickupBody` in `src/text/commerce.ts`), because the customer must wait for our message. An order keeps only the name of its choice, so the order pages know a pickup by a name that begins with "Pick up". They say "Ready to collect" and "Collected" for it.

- A basket with one seller gets that seller's choices (`company` on the product). A seller without choices of its own gets all there are.
- A basket with several gets those of `mixedBy`.
- We don't hide choices by Medusa's `insufficient_inventory`: in a mixed basket it is true for all of them.
- The sellers' names stand on the basket, the payment step, the order and the order email. Medusa doesn't write the seller on every line yet, so for those the shop reads it from the product (`src/lib/sold-by.ts`).

A mixed basket is one order and one payment. In ERPNext each company's part waits for a person (CETECH-ERPNext issue 116).

Tests: `tests/unit/arrives.test.ts` (the clock), `tests/unit/delivery.test.ts` (with Medusa's own words of 25 December 2026), `tests/web/rider.test.ts`, `tests/real/order.test.ts`. The rider's test in the last one is skipped until the Medusa code in our checks has the choice.
