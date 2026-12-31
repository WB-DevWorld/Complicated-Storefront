# Stores and sellers: what every area builds on

One core carries two kinds of store: a **single-brand store**, which sells its own goods, and a **marketplace**, where several businesses sell in one store. This page is the agreement between the people who build the parts side by side. It says which records exist, who owns them, how they refer to each other, and what happens to an order's money.

**State, 31 December 2026: the design. Most of it was built since, and all of it is switched off.** What is built stands in [the areas of the back end](BACK-END.md#the-areas); this page says what is meant and why. Each part's own pull request changes its line. **Built on 28 December, in no server's use yet:** ids, `registry` with the terms and people's rights, and rules 1 to 7 of [keeping businesses apart](#keeping-businesses-apart). How: [the back end](BACK-END.md#businesses-stores-and-seller-places). It is the working direction since the owner ordered building to start on 28 December. Where this page and the code disagree, tell the thread that keeps it, and don't build around it.

**Tried by hand** on 27 December on a throwaway copy of our Medusa (2.24.3): the lines marked *tried*.

## The records

| Record | What it is | Id begins with | Owner (area in `backend/`) |
|---|---|---|---|
| Business | A company or trader. It may own stores, sell in others' stores, or both | `biz_` | `registry` |
| Store | A shop with its own address, look and rules. `kind` is `single` or `marketplace` | `sto_` | `registry` |
| Seller place | The right of one business to sell in one store, with a status | `plc_` | `registry` |
| Terms of a place | Commission and days until payout, from a day on. Rows are only added. The only home of both: a longer wait for a new seller is a row here too | | `registry` |
| Person's rights | What a person may do on the platform, for a business, in a store or in a place | | `registry` |
| Receiving account | Where a business's money goes. Only the payment service's code and the last digits, never the whole number | `rcv_` | `receiving` |
| Plan | What a store may use and what it pays for that | | `plans` |
| Product, version | What a thing is | `prd_`, `ver_` | `catalogue` |
| Offer | One place sells one product: price, stock, condition, delivery | `off_` | `catalogue` |
| Link to Medusa | Which of our ids is which of Medusa's | | `engine` |
| Order | What a customer bought in one checkout | Medusa's own id | Medusa; `sales` keeps the amounts |
| Part | The lines of one place in one order, with their delivery, returns and refunds | `prt_` | `parts` |
| Way of delivery | What one place offers to bring goods to a customer, with regions and a price | `dlo_` | `delivery` |
| Trip | One booking of a part's goods with a carrier. Goods that go out again get a new one, so news of the first never counts for the second | `dlv_` | `delivery` |
| Ledger entry | Who earned or owes what, and why. Rows are only added | `led_` | `ledger` |
| Application, dispute, rating of a seller | The way into a place, and quarrels | | `sellers` |

**Ids** are text: the beginning above and a UUID, made by the core, never used again and never given a meaning. A code that people read, a company's name in ERPNext, a shop's short name or a number in Medusa is a fact *about* a record. It is never its id. Other systems' names for a business or store are kept in `registry`, one row for each system.

**A single-brand store is not a special case.** The system makes its one place when it makes the store, without commission. Code for orders, stock and money has no "if". Only screens look at `kind`: a single-brand store never shows the words seller, commission or offer.

**Our own companies are sellers like any other**, with one difference: the Bridge writes their products into Medusa, and `catalogue` only reads them. `cetech_sellers` on a product is matched to a place by the company's name in ERPNext. A name that matches none is a fault that somebody sees, never a guess.

### Statuses

| Record | Statuses | Who changes it |
|---|---|---|
| Business | `active`, `suspended`, `closed` | The platform |
| Store | `preparing`, `open`, `paused`, `suspended`, `closed` | Its business; `suspended` by the platform |
| Place | `active`, `paused`, `suspended`, `closed` | The seller pauses; the store or the platform suspends |

No place exists before approval: an application belongs to `sellers`. Something may be sold only while the business, the store **and** the place are active or open. `registry` answers that question in one function, and nobody works it out again. When the answer changes, it says `registry.selling`. Suspending stops new sales and new payouts, and the balance stays. Orders already paid are still delivered and refunded. A paused or closed seller is still paid what is owed.

## Which area may use which

An arrow in one direction only. Whoever needs the other direction says an event.

| Area | May use |
|---|---|
| `registry` | `platform` |
| `engine` | `registry` |
| `receiving` | `registry`, `engine` |
| `plans` | `registry` |
| `catalogue` | `registry`, `engine`, `plans`, `stock` |
| `opening` | `registry`, `engine`, `receiving`, `plans` |
| `ledger` | `registry`, only to hear when a place may no longer sell. `plans`, only for its two events about a store's monthly charge. Terms and amounts are handed to it |
| `parts` | `registry`, `engine`, `receiving`, `plans`, `sales`, `ledger` |
| `delivery` | `registry`, `engine`, `parts`, and `sales` only for product codes. Nothing uses `delivery` |
| `sellers` | `registry`, `parts`, `messages` for emails, and of `ledger` and `receiving` only the rules and events that sellers are told of |
| `search` | `registry`, `catalogue` |
| `insight` | Everything, as today |

Each pull request adds its own area to `AREAS` in `backend/src/platform/database.ts` and its own line to `backend/tests/areas.test.ts`. An area is never added empty.

## Keeping businesses apart

1. **Two columns.** Every row that belongs to somebody has `business`: whose data it is. In a marketplace a row that the store's owner may see too also has `host`: the business that owns the store. In a single-brand store both are the same. Where useful it has `store` and `place` as well.
2. **The database refuses the rest.** Each such table has row level security, with one rule: `business` or `host` is the business in `app.business`. The setting is made for one transaction, which can be narrowed further to one store or place (`app.store`, `app.place`). Without it, no row is seen. The platform's own work sets `app.scope` to `platform`. What a person or program changes that way is written in the history.
3. **What the store's owner must not see goes into a table without `host`:** a seller's costs, drafts, bank details and other stores.
4. **The code asks for it.** A transaction for an area can't begin without saying for whom: a business or the platform. `registry` publishes the pattern.
5. **A function that runs with its owner's rights (`security definer`) passes by these rules.** It checks the business itself, or it isn't used.
6. **A wrong id is answered like a missing one:** 404, never 403.
7. **Each new table and each new address gets a line in the attack test**, in the same pull request.

Tables from before keep their column with the shop's short name or sales channel and get `business` and `store` beside it. That is done, and the database fills them in by itself. An order belongs to the business of its sales channel; the shop's name on it only chooses among that business's stores.

**A person** is AccessLobby's number for them, as text. The dashboard's server says who is asking, and `registry` says what that person may do. A business or place in an address or a form is a question, never a proof.

## How an offer sits in Medusa

- **An outside seller's offer is a Medusa product of its own**, in the store's sales channel. Two places never share one *(tried: the same product in two channels has one price unless code is added)*.
- **Each place has its own shipping profile.** Medusa then refuses an order until every seller's delivery is chosen, and adds the fees *(tried)*. With one profile for all, the second delivery replaces the first and a fee is lost *(tried)*.
- **Medusa's codes are ours:** the `sku` is the id of the offer's version, and the handle ends in a part of the offer's id. Medusa refuses the same handle, SKU, barcode or category address twice, also in different stores *(tried)*. The seller's own code and barcode stay in `catalogue`.
- **Categories are visible with every store's key** *(tried)*. The shop shows only those that the core names for the store.
- **Only `engine` writes to Medusa**, apart from the Bridge. Another area says what it wants with the event `engine.wanted`, and hears `engine.done` or `engine.refused`. Each area that needs a new kind of thing in Medusa adds one file to `engine`. `engine` keeps the links and looks regularly whether Medusa still agrees. `sales` goes on reading orders.
- **Nobody of a business or seller gets a login or key for Medusa.** It has no walls inside.

## An order, its parts and its money

**One part for each place in an order.** Which place a line belongs to comes from the link of its variant, as it was when the order was placed. It never comes from the browser. A line without a link stops the part from being made, and a person sees it.

**A part copies what it needs at that moment:** titles, quantities, amounts, and the place's terms. New terms never change an old order.

**The parts of an order add up to the order**, to the last minor unit: goods, less discounts, plus delivery and tax. A test holds this. A discount counts against the seller of the line, unless the store pays for it, and then the part says so.

The events are given out by `ledger` and said by `parts`:

| Event | Said when |
|---|---|
| `orderPaid` | The payment is confirmed. It carries each part with its amounts, commission and share, as they were in the quote that was really paid |
| `partRefunded` | Money really went back, not when it was promised. With the refund's id and its goods, delivery and tax |
| `partDelivered`, `partClosed` | With the time |
| `partHeld` | An open return or quarrel holds a part's money, or lets it go again. `sellers` tells `parts`, and only `parts` says it |

Every other area hears `parts.changed`, which names the part, and asks what is there now. How a part goes from paid to closed: [each seller's part of an order](ORDER-PARTS.md).

**`delivery` says no event about money.** It tells `parts` that goods were sent, arrived or came back, with who said so and when, and `parts` says `partDelivered`. Our own companies' deliveries stay with ERPNext. More: [deliveries](DELIVERIES.md).

An event names the part and what can't change any more. The same event may come twice, and they may come in any order.

**The ledger** has entries whose lines add up to nothing in each currency: what one account gains, another gives. Nothing is changed or deleted, and a mistake is answered by a second entry. Each entry carries what caused it as a unique key, so a repeated event books nothing.

**Commission** is worked out on goods after the seller's own discounts, without delivery and without tax. It is counted on the part and not on each line, and rounded once, half up. After a refund it is worked out again for what remains, and the difference is booked. So a whole refund gives the whole commission back. *These bases are chosen by the builders. The owner may change them; so they are settings of the terms and not fixed in code.*

**We never hold a seller's money.** The payment service divides each payment between the receiving accounts. Three questions are open, and code must not hide them: who pays when a divided payment is refunded, whether a share can wait until delivery, and what the law asks for. Until they are answered, payments are divided only with test keys, and the setting that allows it for real is off.

**When a payment needs the core.** The division is worked out in one place only, `ledger`, because a sum worked out twice will differ once.

- **A store with one place never needs the core to sell.** `engine` puts its receiving account and the platform's fee into Medusa beforehand. The ledger books what the payment service really divided, and says so when that isn't what it would have worked out.
- **A basket in a marketplace gets a quote before the customer pays.** Medusa's payment module asks `parts` once, when the payment begins, with the basket, the payment session and the amount. The answer is kept under a reference of its own, which is also the payment's name at the payment service, and never changes. When the parts don't add up to the amount, or the core doesn't answer within about two seconds, the payment doesn't begin. The customer keeps the basket and can try again. Money is never divided by a guess, and nothing asks the core after the quote.
- **Tried on 28 December** on a real Medusa 2.24.3 with a pretend payment service, for both kinds of store, also with the core away, too slow and answering nonsense ([what was seen](ORDER-PARTS.md#what-was-tried-on-a-real-medusa)).
- **What Medusa keeps about accounts and fees must not be readable with a store key.** That is tried on a real Medusa for products, baskets, orders and channels, with every field asked for by name.

## Who sees what

| Role | Sees and changes | Never sees |
|---|---|---|
| Platform | Every business, store and place; approves, suspends | Passwords, whole account numbers |
| Business's owner | Its own stores, people, places and money | Other businesses |
| Store's staff | One store, with the parts and public offers of its sellers | A seller's other stores, costs and bank details |
| Seller | Its own offers, parts and balance | Other sellers' orders and figures |
| Customer | Their own orders, in the store they bought from. A guest sees one order, through its private link | |

A seller gets the name, address and phone number that a delivery needs, only for its own parts, and no longer than the delivery and its return need them. A seller's figures come from its own offers and parts. A store's owner sees the whole store.

## Customers' accounts

**There is no shared sign-in for all stores.** AccessLobby's owner decided on 28 December 2026 that every shop goes on being reviewed ([the answer](https://github.com/WB-DevWorld/AccessLobby/issues/431)). What counts is who owns the store, not who sells in it:

| Store | Its customers |
|---|---|
| Of the platform owner's own companies, also when outside sellers sell in it | Guests from the first day. Accounts once AccessLobby has reviewed the store's own registration |
| Of an outside company, of either kind | Guests only, until AccessLobby has rules for outside apps. There is no date for that |

- **No area may need an account.** This is a rule for what is being built, not a statement that all of it exists: paying, following a part, asking for a return and opening a quarrel must work for a guest, through [the order's private link](ORDER-EMAILS.md).
- **Opening a store never switches sign-in on,** and no plan or page promises an outside store customer accounts. A person types a store's registration into its settings after the review. `registry` has no mark yet for the owner's own companies; whoever files registrations automatically needs one, set only by the platform.
- **What only an account can do stays away in a store without one,** such as an address book. It isn't shown and then refused.
- **Businesses, their staff and sellers are not customers.** They sign in to the dashboard, which has its own registration. Nothing changes for them.

## Building it side by side

- **Database steps merge one after another,** in any order once `registry` is in. Each area has its own folder and changes no other area's tables. A table may point to the ids in `registry`, and to no other area's.
- **Everything arrives switched off,** with its word in `BACKEND_PARTS`.
- **Until another area is merged,** put a small file with the functions you need between you and it, with the names from this page, and one made-up answer for tests.
- **A change to this page** goes to its keeper first when it touches an id, an event, a status, a column of rule 1 or the direction of an arrow. Everything else inside an area is decided by whoever builds it.
