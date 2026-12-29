# The back end

The one home of our own business logic: what keeps a business record, talks to another system on a schedule, sends messages, or must survive a restart. Until 26 December 2026 it was called the growth service. Why it exists: [the decision](../decisions/nestjs-back-end.md).

**State, 28 December 2026.** Built and tested on one computer and in GitHub's checks: the foundation (`platform`), `sales`, day totals in `measuring` and what customers ask in `service`, referral partners in `partners`, emails in `messages`, spending in `marketing`, and the report on sales and profit in `insight`, each with its way to the dashboard. **Not deployed, and nothing uses it:** every piece has a setting, and all are off. Tested with a real Postgres, the built dashboard and a pretend Medusa. Reading orders was also tried by hand against CETECH Medusa's real code on one computer. Every other area below is planned.

## The whole picture

```mermaid
flowchart LR
  C[Customers, partners, advertisers] --> S[Shop<br/>Next.js]
  Staff --> D[Dashboard<br/>Payload]
  S -->|what it needs, never waits long| G[Back end<br/>NestJS]
  D -->|staff screens ask it| G
  G --> P[(Its own Postgres<br/>one schema for each area)]
  W[Its worker<br/>same code] --> P
  W -->|every few minutes: which orders changed?| M[Medusa: baskets, orders, promotions]
  M -.->|signed notice, only quicker| G
  W -.->|costs, commission owed, points: planned| E[ERPNext: books]
```

- **The shop and the dashboard stay the only screens.** The service has no pages of its own.
- **The shop never needs it to sell.** When it is away, a banner or a poll is missing and the checkout is not.

## Who owns which fact

| Fact | Owner | The back end |
|---|---|---|
| Orders, payments, refunds, discounts | Medusa | Keeps a copy of the amounts to count with, without the customer |
| Costs, books, invoices, commission booked and paid, points | ERPNext | Reads them. Hands over what should be booked |
| A partner's terms, what each order earned them, and who approved it | **The back end** | Staff approve in the dashboard and write the sum into ERPNext ([how](REFERRALS.md#what-a-partner-earns)) |
| What a seller in a marketplace store earned, and what they are owed | **The back end** ([ledger](SELLER-LEDGER.md)) | |
| Products, texts, pictures, stock | PIM and ERPNext, through Medusa | Keeps only their numbers, and a dated copy of names and stock to report on |
| What outside businesses sell, and its price | **The back end** ([offers](OFFERS.md)) | |
| Who a person is | AccessLobby | Keeps only AccessLobby's number |
| Shops, staff, roles, articles, reviews | The dashboard | Never decides who may do what: the dashboard checks the right and then asks |
| Customers' questions, returns, wishes; day totals; referral partners | The dashboard until each has moved ([the steps](#the-way-there)), then **the back end** | |
| Campaigns and what was spent on them, clicks, claims, bookings, entries, votes | **The back end** | |

## The areas

| Area | Owns | May use | State |
|---|---|---|---|
| `platform` | Database, jobs, events, amounts, health. Later: sign-in of staff and services, history | Nothing | Built, without sign-in. Jobs are [shared out fairly](#jobs-and-whose-turn-it-is) between businesses. The dashboard keeps the history, and `platform/history.ts` hands it the lines |
| `registry` | Businesses, stores, seller places and their terms, their lasting ids, what other systems call them, and who may do what there ([how](#businesses-stores-and-seller-places)) | `platform` only. Every area may use it | Built. The other areas ask it whose their rows are. The dashboard tells it of brands and shops with `BACKEND_PARTS=registry`, off until then |
| `sales` | What Medusa says about orders. The only area that reads orders there. It also [passes staff's orders through](BRAND-ORDERS.md#asked-through-the-back-end) to the dashboard, and keeps nothing of them | `registry` | Built, switched off |
| `engine` | What we make in Medusa, and which of our ids is which of Medusa's. The only area that writes there | `platform` only | Built for a store's sales channel, key and stock place, for a seller's shipping profile and offers, for parcels and refunds, and for ways of delivery |
| `receiving` | Where a business's money goes: its accounts at Paystack, and which one counts for which store or seller ([how](RECEIVING-ACCOUNTS.md)) | `registry`, `messages` | Built, tried with a pretend Paystack only |
| `plans` | What a store may use and pays for, and what it owes for each month ([how](PLANS.md)) | `registry` | Built. No plan exists until the owner types one, and charging is off |
| `opening` | How far a store is that a business opens by itself, and what Medusa is told about who is paid there ([how](OPENING-A-STORE.md)) | `registry`, `engine`, `receiving`, `plans` | Built. The dashboard's pages for it are switched off |
| `joining` | Businesses that ask to sell in a shop or to open a store of their own, until some days after the answer. Email addresses of strangers are in it ([how](ASKING-TO-JOIN.md)) | `registry` | Built, switched off |
| `parts` | Whose the goods, parcels, returns and refunds of an order are, and how a payment is divided ([how](ORDER-PARTS.md)) | `registry`, `engine`, `receiving`, `plans`, `ledger`, `sales` | Built, switched off |
| `delivery` | The ways of delivery that sellers offer, and the trips that the Delivery Engine makes with a part's goods ([how](DELIVERIES.md)) | `registry`, `engine`, `parts`, `sales` | Built, switched off. Delivery HQ is on no server yet |
| `ledger` | What each seller, store and the platform earned, payouts, and the nightly comparison with Paystack ([how](SELLER-LEDGER.md)) | `registry`, `plans` | Built, switched off. `parts` gives it orders |
| `measuring` | Day totals: visits, steps to an order, searches without a result, pieces sold, texts read. No person in them | `registry` | Built, switched off |
| `service` | What customers ask: questions, returns, wishes, requests for a trade account, and the way of the last two to ERPNext. Names and contacts are in it | `registry`, `messages` | Built, switched off |
| `messages` | Every email, once each: who may send, what was sent. What bounces later isn't seen yet | `platform` only | Built for staff's answers and for disputes with sellers and [order emails](ORDER-EMAILS.md#sent-by-the-back-end), switched off: until then the shop's server sends them |
| `marketing` | Campaigns, spending, leads, groups of customers, sending through outside services | `registry` | Spending is built, with its form in the dashboard, switched off. The rest is planned |
| `partners` | Affiliates, referrals, influencers: codes, claims, approval, the list to pay out | `registry`, `sales` | Referral partners, what each code brought, [what that earns them](REFERRALS.md#what-a-partner-earns), approval and the list for ERPNext are built, switched off. Claims without a code are planned |
| `advertising` | Advertisers, places, bookings, views and clicks, what to bill | `platform` only | Planned |
| `engagement` | Contests, giveaways, polls, surveys, rewards. Points themselves stay in ERPNext | `sales` | Planned |
| `content` | Sponsored and paid content, memberships: terms and ends. The texts stay in the dashboard | `sales`, `advertising` | Planned |
| `catalogue` | What outside businesses sell: products, offers, prices, counts, and where each value came from. Never our own companies' products ([offers](OFFERS.md)) | `registry`, `engine`, `plans`, `stock` | Built, with the store's pages in the dashboard, switched off |
| `sellers` | How another business comes to sell in a store: invitations, applications, terms, why somebody is stopped, limits ([how](SELLERS.md)). [Disputes with sellers and ratings of them](DISPUTES-AND-RATINGS.md) | `platform`, `registry`, `parts`, `messages`, `ledger` (its rules and its event of a payout), `receiving` (its event that an account is to change) | Built, switched off: no store takes sellers yet |
| `stock` | What each sales channel has in stock, as Medusa said at the last look, and the days without. Medusa stays the owner | `registry` | Built, switched off ([how it reads](STORE-REVIEWS.md#how-stock-is-read)) |
| `insight` | Revenue generated, revenue attributed, profit; what sells and what is missing. Reads from all, and nothing reads from it | All others | Both reports are built, with their pages in the dashboard, switched off. Profit waits for costs. [What sells](STORE-REVIEWS.md) uses the lines of `parts` as soon as it reads orders |
| `search` | A copy of what stores show to everybody, to find goods over all of them. It can be read again at any time | `registry`; `catalogue` once it says that two sellers offer the same thing | [Built](SEARCH-ALL-STORES.md), with its pages in the shop. Off until `BACKEND_PARTS` names `search` |
| `privacy` | Nothing. It asks the areas that keep people for [one person's data](ONE-PERSONS-DATA.md), and to erase it | `service`, `messages`, `partners`, `sellers`, `parts`, `registry`, `opening`, `joining`, `sales` | Built, with its page for the platform's owner, switched off until `BACKEND_PARTS` names `privacy` |

An area is made when its first feature is built, never empty in advance. The areas for businesses, stores, sellers, offers, parts of an order and the ledger, and what they agreed on: [Stores and sellers](STORES-AND-SELLERS.md).

**Three figures that are never mixed.** Generated: what customers paid, less refunds. Attributed: the part of it that a campaign or partner is credited with, by a named rule. An order can carry both a referral code and a campaign. The profit report credits it once, to the newer of the two, so attributed revenue never exceeds generated. Profit: generated, less every cost. While one cost isn't known there is no profit figure, and the report names what is missing. A missing cost never counts as nothing. An area can say what it knows; only `insight` puts them side by side.

## Rules, and what enforces them

| Rule | Enforced by |
|---|---|
| An area reaches only its own tables | Postgres: each transaction runs with the area's own role. `backend/tests/platform.test.ts` tries to break it |
| Work for one business reaches no row of another | Postgres: row rules, put up with `platform.wall`. `backend/tests/registry.test.ts` fails when a table has none and isn't on its list. `backend/tests/walls.test.ts` attacks every table with two businesses, and fails when a new table has no rows there |
| No address answers one shop with what is another's, and somebody else's id is answered like one that nobody has | `backend/tests/addresses.test.ts` asks every address so. It fails for a new address until it has a line |
| Only listed files may reach all businesses at once (`db.as`) | `FOR_ALL` in `backend/tests/areas.test.ts` |
| A table points to no other area's tables, except the registry's | The same test |
| An area uses another only through its `index.ts`, and only if the list allows it | `backend/tests/areas.test.ts` |
| No circles between areas | The same test |
| When the other area must act, say an event; when you need an answer, ask its service | Review |
| An event is stored in the same transaction as the change it tells of | `Events.say` takes the transaction |
| What a listener writes happens once. What it does outside may happen twice, so it carries a key | The worker finishes the job in the listener's own transaction. Outside effects: review |
| No transaction stays open while another system is asked | `events.onAsking` for a job that asks. That a job uses it: review |
| One business's jobs don't hold up another's | [Lanes and turns](#jobs-and-whose-turn-it-is), and `backend/tests/platform.test.ts` |
| Amounts are whole minor units beside a currency. Two currencies are never added | `minorOf` in `backend/src/platform/money.ts`; the sums: review |
| Only the dashboard's server gets in, with the key in `BACKEND_KEY`. The dashboard checks a person's right first. Where money, plans, orders of sellers or people are changed, the back end decides [once more by itself](#who-may-do-what) | `FromDashboard` in `backend/src/platform/door.ts`. Every area that answers the dashboard uses it |
| Who asks comes from the dashboard's server, as AccessLobby's number for the person, and never from the browser or in the question itself. A request that names nobody gets nothing | `@Who()` in `backend/src/platform/who.ts`, `whoAsks` in `dashboard/src/auth.ts`. That a call for a person uses it: review |
| No name, email, phone or address without a written reason | `sales` never keeps one, and a test holds the exact list of what it asks for. For the partners' report it asks Medusa for the email on an order, only to say whether it is the partner's own. Names and addresses on staff's orders pass through and stand in no table and no log |
| A report never shows a part of the orders as if it were all | `Sales.completeUntil()` says up to when every order is here. That a report asks it: review |
| An email goes out once. Whoever moves it out of "waiting" sends it, and nobody takes over one that is being sent | The database, and `backend/tests/messages.test.ts` |
| A message from outside is only a hint. The source is asked again | `sales` |
| A database step that has run is never changed | `backend/src/migrate.ts` compares a fingerprint |

**Limits of the roles and row rules.** They catch mistakes, not an attacker inside the program: the program's login may take on every area's role and say that it works for any business. A `security definer` function passes by them and has to look itself.

## Businesses, stores and seller places

**VERIFIED** on 28 December 2026 by `backend/tests/registry.test.ts` and `backend/tests/walls.test.ts`, on one computer; a filled database from before was brought up to date there as well. Code: `backend/src/registry/`, `backend/src/platform/ids.ts`, `backend/migrations/registry/`.

| Record | Its id | Statuses |
|---|---|---|
| Business: a company or trader. There is none before it is approved | `biz_` and a UUID | `active`, `suspended`, `closed` |
| Store of one business, with one seller (`single`) or a `marketplace` | `sto_…` | `preparing`, `open`, `paused`, `suspended`, `closed` |
| Seller place: one business may sell in one store. Every store has one of its own business | `plc_…` | `active`, `paused`, `suspended`, `closed` |

- **An id never changes and nothing is deleted.** `key` is the shop's short name in the dashboard and on orders. What Medusa, ERPNext or AccessLobby call a business or store is one row for each in `registry.names`.
- **May something be sold now?** `Place.sells` is the one answer: the place and both businesses are active and the store is open. When it changes for any of these reasons, the registry says the event `selling` for each place it touches. Other changes are `businessChanged`, `storeChanged` and `placeChanged`. An event carries ids only: ask how it is now.
- **Terms** (commission, days until payout) count from a day on and are only added. Without any, `termsOf` answers null, and nobody may guess. A store's own place pays nothing.
- **Every change says who made it** and writes a line in `registry.history`. Whether that person may is checked before the registry is asked.

### A table with a business's rows

| Whose row | Columns and the key that keeps them right |
|---|---|
| A store's | `business`, `store`: `foreign key (store, business) references registry.stores (id, business) on update cascade` |
| A seller's, and the store may see it too, such as a part of an order | `business` (who sells), `host` (whose store), `store`, `place`: `foreign key (place, business, host, store) references registry.places (id, business, host, store) on update cascade` |
| A seller's alone, such as a cost or a draft | `business`, `place`, and no `host`: `foreign key (place, business) references registry.places (id, business) on update cascade` |

The types are `platform.business_id`, `platform.store_id` and `platform.place_id`. After each `create table` comes `select platform.wall('area.table');`.

```ts
// Rows of this business, or that others share with it. Narrower with { business, store } or { business, place }.
await this.db.within({ business }, "parts", (tx) => tx.query("select … from parts.parts where store = $1", [store]))
// Only looking, and put together from several questions: all of them see the same moment, so a change in between never shows half of itself.
await this.db.looking({ business }, "parts", async (tx) => { …the part, then its parcels, returns and refunds… })
// Together with the caller's own change, or not at all: every function of the registry takes the open transaction last.
await this.db.within({ business }, "sellers", async (tx) => { …; await this.registry.changePlace(place, { status: "paused", by }, tx) })
```

Work for one `place` reaches no row of a table without that column, so a table that is joined to a seller's rows needs `place` too.

Write the `where` all the same: the wall is the second line, and an index needs it. An id from an address or a form is a question: look up whose it is before you work for it.

### The tables from before the registry

Orders, day totals, questions, wishes, partners, spending and emails name a shop by its short name, or a sales channel in Medusa. The database adds `business` and `store` itself (`registry.mark`, a trigger on each table), so no writing of a row can leave them out or name the wrong ones.

| The row names | Its store |
|---|---|
| A shop's short name, which only the dashboard's server sends | The store with this `key`. A name the registry doesn't know gets a store of the platform's own business. `Registry.giveStore` hands it to its real business later, once, and every row in every area goes along |
| A sales channel: orders and spending | The store this channel belongs to in `registry.names`. Until somebody says so, both are empty and only the platform's own work sees the row; it is filled in by itself afterwards |

**The channel decides, not the shop's name on an order.** A customer's own browser can write that name. It only chooses between stores of the business that the channel belongs to. For one shop's work use `registry.inShop(shop, area, work)`: it reaches that store's rows and no others.

### Where the registry gets brands and shops from

With `BACKEND_PARTS=registry` the dashboard sends its whole list of brands and shops soon after its start, within a minute of any change, and once an hour (`dashboard/src/listed.ts` to `backend/src/registry/listed.ts`). The registry follows, one record at a time, so that one that can't be taken over holds nothing up.

| In the dashboard | In the registry |
|---|---|
| A brand, active or being set up; suspended; closed | A business that is `active`; `suspended`; `closed`. The country is where the goods of its first shop leave from, `ZZ` while nobody has said it |
| A shop without a brand | A store of the platform's own business, until it gets a brand |
| Public; closed for now, or taken back; never public | `open`; `paused`; `preparing`. What the platform suspended or closed in the registry stays so |
| The short name | `key`. It can change only while the store is `preparing` |
| The sales channel | A row in `registry.names`. Two shops of one brand may share one. Of different brands, neither gets it |

What it refuses stands in the dashboard's log as `registry_left_out`, with the reason: a shop that moves to another brand, a second sales channel for one shop, a channel that two brands share. A person has to decide those. **Once a shop's channel is known, reports for it with any other channel are refused.**

### Who may do what

**VERIFIED** on 28 December 2026 by `backend/tests/rights.test.ts`, `backend/tests/people.test.ts` and, in a browser, `dashboard/tests/business.test.ts`, on one computer and on no server. The dashboard's own [roles for shops](BRANDS-AND-STAFF.md) go on as before, and the two know nothing of each other yet.

A person is AccessLobby's number, with the name they had at their last visit so that others know who it is. Somebody gives them something for a whole business, for one store or for one seller place: everything, as an owner, or single rights, with a last day if wanted. The names are in `backend/src/registry/rights.ts`. Add one with the code that asks for it.

```ts
// Whose it is, for db.within. Refuses otherwise: 404 to somebody with nothing there, 403 to somebody who works there.
const where = await this.rights.must(who.id, "offers.edit", { place })
```

- **Of a business its owner reaches everything, and nothing of another.** A store's owner has no right in the place of an outside seller, and a seller none in the store.
- **Nobody gives or takes away more than they have,** only an owner decides about owners, and the last owner can't leave. A program that gives a right, such as an area that approves a seller, has to check by itself.
- **People of a suspended or closed business can look,** which is every right that ends in `.see`, and change nothing. At a suspended or closed **seller place** they can also finish what is open: send and pay back orders, answer disputes, change the contact details, and leave. New offers, deliveries and people wait.
- **The platform's owner** is `OWNER_PERSON_ID`, the same setting as the dashboard's. They alone decide about the platform's staff, who reach every business with the rights they were given.

The dashboard's server asks for the person who is signed in (`askBackend` with `who`). All of them are `POST`, and refuse a request that names nobody with 401:

| Address | What it does |
|---|---|
| `registry/mine` | Where this person has anything, with the names for a menu, and whether they are the platform's |
| `registry/businesses` | Every business with its stores and how many owners it has. Only for the platform's people |
| `registry/here` | What a page about one store or place begins with: its names, what this person may do there now, and for the store's people what each seller is called. For anybody who works there. Every other address decides again by itself |
| `registry/people` | Everybody with something exactly there: a business, a store or a seller place. Beside them who reaches it from above, the open invitations, what whoever asks may give, and what a business has inside. Only for whoever decides about its people |
| `registry/people/invite`, `registry/people/withdraw` | Makes a link that gives one person something there, or ends it |
| `registry/ours`, `registry/ours/among` | Whether a business is one of the companies of the platform's owner. Everybody starts as "no", and only the owner (`OWNER_PERSON_ID`) can say so, not the staff and not the business. The second, without a person, takes stores by their short names (`keys`) and answers those that belong to such a company; a store that isn't in the answer counts as "no". Shared sign-in for customers needs it |
| `registry/invitation/look`, `registry/invitation/accept` | What a link offers, for whoever has it and without a person; and taking it |
| `registry/people/give`, `registry/people/take` | Gives a person exactly this in place of what they had there, or takes it away. Anybody may take away their own |
| `registry/staff` | The platform's staff. Only for its owner |

**The pages.** One set for a business, a store and a seller's place, in the dashboard's own server but outside its staff pages, because most who use them are no staff there. They are there while `BACKEND_PARTS` names `registry`. No area makes a second page for this: link to `/business/` and the id.

| Page | What is on it |
|---|---|
| `/business` | Where I work, what I may do there, and stopping. For the platform's people also every business, to find the ones without an owner. The platform's owner finds it in the dashboard's menu |
| `/business/` and an id | Who works there, what each may do and until when, changing and removing them, inviting somebody, links nobody has used |
| `/business/invitation` | What a link offers, and accepting it after signing in |
| `/business/`, an id and `/orders` or `/money` | [Orders](ORDER-PARTS.md#the-pages) and [money](SELLER-LEDGER.md#the-pages), for whoever may see them |

- **An invitation link** works once and for seven days, and shows only when it is made. We send no email. The database keeps its fingerprint. Its secret stands behind the `#`, so it reaches no log, and the page takes it out of the address. It is worth nothing once whoever made it may no longer give what is in it. An invitation never replaces what somebody has.
- **A new right** needs its words for people in `dashboard/src/components/right-words.ts`. The test fails without them.

### The order of database steps

`platform` runs first, then `registry`, then the other areas. As those never point to each other's tables, their order means nothing, and whoever is green merges. An area that grants something to another area's role comes after it in `AREAS`. Two people never add steps to the same area at the same time: ask its owner for a number.

## How the profit report counts

`insight` works a report out anew each time (`backend/src/insight/profit.ts`), for one sales channel, the days asked for and one currency.

| Figure | How |
|---|---|
| Generated | Goods and delivery after discounts, without tax, for as much of the total as was paid and not paid back. The total is what was ordered: Medusa takes refunds off its own, and `sales` puts them back |
| Attributed | The generated amount of orders credited to a campaign's or partner's link opened in the 30 days before the order. The newer link counts, so an order is credited once |
| Before marketing | Generated, less the cost of goods, payment fees, packing, delivery and commission |
| Spent | What staff wrote down for a campaign. An entry for several days is spread evenly over them. Orders of a campaign without an entry have an unknown cost, not none: write 0 for a free one |
| Profit | Before marketing, less spent. Rent and wages are not in it: operating profit comes from ERPNext |

- **Orders count on the day they were placed.** A later refund changes that earlier day.
- **Unpaid and cancelled orders wait outside**, counted but without money. So does cash that the rider collects, until Medusa has it as paid. An order that was paid back keeps its costs.
- **Test money is left out where it is known.** Until [M18](../plan/REQUESTS-TO-TEAMS.md), every order is reported as one that may be a test.
- **A wrong entry of spending is taken back, never changed**, and it stays on record who wrote it.
- **It is for deciding, not for the books.** ERPNext has the last word.

**Today it gives no profit**, because nobody tells it the costs: [E9](../plan/REQUESTS-TO-TEAMS.md) asks ERPNext. It gives none either while it isn't known that all orders of the days are here.

**The page** is "Sales and profit" in the dashboard (`dashboard/src/profit.ts`). Seeing it takes `reports.see`, the amounts of orders `money.see` too, and writing down what a campaign cost `referrals.manage`. A shop that shares its sales channel with another gets no report, because spending is kept by channel. **Look at that on staging before switching it on.**

## How an order arrives

1. Every `MEDUSA_SECONDS` the worker asks Medusa which orders and which payments changed since its last look. Both, because taking a payment doesn't move the order's own time ([what we saw](../../LESSONS_LEARNED.md#an-orders-last-change-didnt-move-when-it-was-paid)). Orders of the last 90 days are read again until their money is settled. The first look reads every order there is, and one that fails goes on where it stopped.
2. A signed notice from Medusa only makes it quicker. It is kept once, together with a job, and the worker reads that order as it is now, so notices may come late, twice or in the wrong order. The notice's sales channel (`order.sales_channel_id`) says whose turn the reading is; without it we look at what we keep of the order, and an order that nobody knows yet shares one turn with others like it. A channel that no store has claimed takes turns by itself.
3. When something we keep is new or different, it says `orderChanged`. Each listening area gets a job of its own.
4. When something fails, the job waits and tries again, 16 times over about 38 hours. Then it waits for a person, and `/healthz` counts it.

## Jobs, and whose turn it is

**VERIFIED** on 28 December 2026 by `backend/tests/platform.test.ts` and measured on one computer with four cores. Code: `backend/src/platform/events.ts`, `lanes.ts` and `backend/src/work.ts`.

- **Turns.** Each job belongs to a business, and the worker goes round the businesses, one job each. `events.say` finds the business itself: from the work it is said in, or from `business` in the event. A fourth argument names it.
- **Lanes.** `payment` for what a payment waits for, `usual`, and `bulk` for what may take its time. Each has places of its own, so a full lane doesn't stop another. `events.on(…, "bulk")` puts a listener's jobs there.
- **Places.** One process does `JOBS_AT_ONCE` jobs side by side, 16 when nothing is said: 6 for `payment`, 4 for `bulk`, 6 for `usual`. One business never takes more than half of a lane. So one store has at most three orders read at the same time by each process, and Medusa sees at most six of these questions at once from it.
- **A job that asks another system** uses `events.onAsking`: `ask` runs with no transaction open, and `keep` writes the answer and finishes the job in one. If the process stops while it asks, another one takes the job up again after its time limit, so what it asks for must be safe to ask twice.

| Measured | Before | Now |
|---|---|---|
| A quick job behind 100 jobs of 0.05 seconds of another business | 5.5 seconds | 4 milliseconds |
| The same behind 100,000 waiting jobs of another business | Not measured | 42 milliseconds |
| Empty jobs in a second: of 5,000 businesses, of one | About 4,100, one after the other | About 2,000, about 800 |

**Orders.** 2,000 orders at once for a marketplace with 200 sellers, one worker, a pretend Medusa, measured on 28 December 2026 with `pnpm test:scale orders`:

| | Turns, but none for reading an order | Now |
|---|---|---|
| Orders in a second, Medusa answers in 30 ms | 18.9 | 46.3 |
| The same, Medusa answers in 150 ms | Not measured. 2.8 before there were turns | 16.3 |
| The order of another store, told of last | Waited 84 seconds | Waited 1 to 2 seconds |
| Questions to Medusa for one order | 2 | 1 |

20,000 orders at once with two workers: all done in 579 seconds, 34.6 a second, every count exact, and the other store's order after 2 seconds. With one database for both workers, Postgres did most of the work.

**Seen there, repaired afterwards.** An order was asked 1.5 times on average, and the ledger stood almost still between 300 and 400 seconds. **LIKELY** the round of `parts` that looks for orders nobody told it of (`parts.earlier`, every `PARTS_SECONDS`, 300 there): it began while thousands still waited for their turn, and asked for those a second time. Since then that round leaves orders of the last 10 minutes to a later one, longer than those 20,000 took. Measured again the same evening with everything merged by then: each order was asked once, and the ledger never stood still.

**It takes a little longer since.** The same 20,000 orders took 706 seconds, 28.3 a second, every count exact. **LIKELY** because an order now makes 7 jobs and not 5: emails to sellers and trips with the carrier listen to every part of an order too, also while they are switched off. Five times the speed that January 2028 needs is left, so nothing was changed for it.

**One question for a new order.** `sales` reads an order that it doesn't know yet with its lines, when `parts` is on, and keeps that answer in `sales.copies` for a day at most, without anything about the customer. `parts` takes it for an order that it has never seen, if the order's facts haven't changed since. For everything that happens later it asks Medusa itself, so an older answer never undoes a newer one.

Many empty jobs in a row are slower than before, because each choice looks whose turn it is. Real jobs take longer than that choice. `/healthz` gives the late jobs, how many businesses wait for one (`lateFor`), the oldest one's age and those given up.

**Known gaps.** A part of a payment, or a refund that was owed, more than 90 days after the order is missed unless a notice comes. An order that can't be understood stops the look, and its number is in the log (`order_not_understood`): the facts then stand still instead of hiding it. Medusa sends its notices only to the Bridge today, so there are none here yet.

## How something is made in Medusa

Another area wants a thing there, such as a sales channel for a new store. It calls `Engine.want` in the transaction that made it necessary, with our own id, the facts and a word of its own (`about`). The worker makes it and says `engine.done` with Medusa's number, or `engine.refused` with the reason.

- **Nothing is made twice.** Each kind looks first for what it made before: by the number we kept, else by our id, which it leaves on the thing. So a job may be cut off right after Medusa did its part, and run again.
- **No transaction is open while Medusa thinks,** so a slow Medusa doesn't use up the database's connections. Who works on which thing stands in `engine.at_work` instead of a lock. A second worker waits up to five seconds, and then its job comes back later. When a worker dies, another may go on after 160 seconds. All questions for one thing together have 120.
- **An older wish never undoes a newer one,** also when it waited and comes later.
- **Something else is needed first,** such as a seller's first goods before their way of delivery: the wish waits in `engine.waiting`, without failing and without calling anybody, and goes on by itself when that is made.
- **Medusa away** means the job waits. **Medusa says no** (400, 404, 422) means that trying again won't help: the asking area is told, and the reason is in `engine.links`.
- **A sales channel carries `core` in its metadata:** `store`, `kind`, and who gets the money (`receiving`, `percent` in hundredths, `fixed` in minor units, `currency`). Medusa's payment module reads it there, so that a single-brand store sells while the back end is away: built in [their pull request 113](https://github.com/WB-DevWorld/CETECH_Medusa/pull/113), not merged yet. Everybody with an admin key can change a channel, so the engine signs `core` ([how](OPENING-A-STORE.md#who-gets-the-money-is-signed)), and Medusa takes no payment without that signature. No store's key can read it ([what we tried](../../LESSONS_LEARNED.md#what-a-stores-key-can-read-in-medusa)).

**A new kind** is one file in `backend/src/engine/kinds/` and one line in its `index.ts`. **Trying it on a real Medusa:** `MEDUSA_TRIAL_URL=… MEDUSA_TRIAL_KEY=… pnpm vitest run engine` in `backend/`, with a throwaway copy, because it makes channels and keys there.

## The way there

Each step is one or more small pull requests. The old way stays until the new one shows the same numbers, and a setting switches between them.

| Step | What | When it may run | How to go back |
|---|---|---|---|
| 0 | The foundation: `platform` and `sales` | Built | Delete the folder |
| 1 | `measuring`: day totals leave the dashboard. The smallest piece and without personal data, so it proves the way: the door for the dashboard, copy, switch | Built, off ([how it moves](#how-the-day-totals-move)). On staging when it costs the opening nothing | Empty the setting: the dashboard counts again |
| 2 | `service`: questions, returns, wishes and the way to ERPNext | Built, off ([how it is switched](#how-what-customers-ask-is-switched)), and tried only with made-up customers. Switched on once step 1 has counted on staging without a fault. Best before the first shop keeps its questions, because then there is nothing to move | Empty the setting. What came in meanwhile stays in the back end |
| 3 | `partners`: referral partners. The dashboard's orders page and referral report ask `sales` and no longer Medusa | Partners and their report are built, off ([how they are switched](REFERRALS.md#kept-by-the-back-end)). Before the first partner is written down, and once orders are read from Medusa. The orders pages can ask `sales` too: built, off, with [the word `orders`](BRAND-ORDERS.md#asked-through-the-back-end). Products are still asked by the dashboard | The same |
| 4 | The profit report as a page in the dashboard, and the regular look at Medusa | Both built, off. Shown to staff once compared by hand with Medusa and ERPNext, after the first paid orders | Hide the page |
| 5 | `messages`: the answers' emails first, then order emails, until Medusa sends its own. Newsletter sign-up, trade requests, requests for a price | The answers' emails ([how they are switched](CUSTOMER-SUPPORT.md)), [order emails](ORDER-EMAILS.md#sent-by-the-back-end) (`mail`) and trade requests (`trade`, [how](SIGN-IN.md)) are built, off. Switched on after the first paid orders | The shop sends again |
| 6 | Look again: did the dashboard get simpler? And brands' domains: move them or leave them | Three months after the opening | |
| Later | `engagement`, `advertising`, `content`, one at a time | Each with its first real use | Each is off in every shop until then |

**One step is one piece:** built beside the old one, both shown to give the same answer, switched by one setting, and the old code taken out one release later. From 27 December 2026 the owner wants the steps built side by side and as fast as they are safe, so several wait for their switch at once. Each is still switched on by itself.

**What does not move:** the shop's pages, basket and checkout; the dashboard's shops, texts, pictures, menus, staff, rights and reviews. There the tool does the work, and moving would mean building the tool again.

## How the day totals move

The shop notices nothing: it goes on sending to the dashboard, which passes everything on (`dashboard/src/backend.ts`, `dashboard/src/totals.ts`).

**Switch on:** run the back end with its tables made (`dist/migrate.js`), then set `BACKEND_URL` and `BACKEND_KEY` on the dashboard and `BACKEND_KEY` on the back end. At its start the dashboard hands over what it had counted, and does so once more ten minutes later. Look for `totals_handed_over` in its log. Until then the page shows only what is new.

**Go back:** empty the two settings. The dashboard counts again from what it had. What the back end counted in between isn't shown then, but isn't lost: when it is switched on again, both parts are there.

- **Handing over can be repeated.** What the dashboard had is kept apart (`carried`) and set, never added, so nothing counts twice.
- **While the back end is away** the shop keeps its numbers and sends them later. The page with the numbers says so, a shop's own copy can't be downloaded, and the rest of the dashboard goes on.
- **One batch can count twice** if its answer got lost in the very moment of the switch. That is 15 seconds of visits.
- **The old code** goes one release after the back end has counted on a server without a fault.

`dashboard/tests/backend.test.ts` does all of it with both built apps and compares the page, the pieces sold and the shop's own copy.

## How what customers ask is switched

The shop and staff notice nothing. The shop goes on talking to the dashboard, and staff see the same pages. The dashboard keeps the shops, the staff, their rights, the ready-made answers and the history. It checks each right first and then asks (`dashboard/src/service.ts`).

**Switch on:** the back end runs, `BACKEND_URL` and `BACKEND_KEY` are set, and `BACKEND_PARTS=service` on the dashboard. For the way to ERPNext the back end needs `ERPNEXT_URL` and `ERPNEXT_LOGINS` too; `deploy/dashboard.yml` gives both containers the same ones, and only one of the two sends.

- **What the dashboard already holds is moved only when told to.** Without that it goes on alone and says `service_not_used` at its start, so staff never see half of the list. **To move it:** make a copy of the dashboard's database, set `BACKEND_PARTS` to `service move`, and Deploy. At its start the dashboard copies every request, message, wish and line for ERPNext with its number, says `service_moved` with how many, and uses the back end from then on. Take `move` out again afterwards. The same word moves [referral partners](REFERRALS.md#kept-by-the-back-end).
- **A move is whole or it isn't there.** The back end counts what arrived before anybody uses it, and one that stopped in the middle begins anew. When it holds something else already, it refuses, and the log says `service_not_moved`: a person has to look at both lists.
- **The dashboard's own lists stay as they were**, unused, until the old code goes. They hold personal data: whoever deletes a customer's request meanwhile has to delete it there too. The back end remembers their fingerprint, so that a later start knows they were moved.
- **While the back end is away at such a start,** nobody can tell which list is the right one. Then the pages say that it can't be reached, instead of showing the old one.
- **Go back:** empty `BACKEND_PARTS`. The dashboard keeps new requests itself. Those that came in meanwhile stay in the back end, nobody sees them on the page, and nothing copies them back. After the first new request the dashboard doesn't switch on again by itself, and a move is refused.
- **While the back end is away** the shop sends a customer's message to staff by email, as it does without the dashboard. The pages for staff say that what customers ask can't be reached, and the rest goes on.
- **The history** stays in the dashboard. The back end writes each line down with the change itself, and the dashboard takes it right afterwards, or within a minute. Each line arrives once.
- **The same tests hold for both ways:** `TEST_BACKEND=1` runs the dashboard's own tests of questions, returns and wishes with the back end beside it. GitHub does both, also for a change to `backend/` alone.

**Until the old code goes,** every change to questions, returns or wishes is made in both places: `dashboard/src/requests.ts`, `wants.ts`, `want-lines.ts`, and `backend/src/service/`. It goes one release after the switch has worked on a server.

## What we copy from Matlao

Matlao ([ContentDomains](https://github.com/WB-DevWorld/ContentDomains), same owner) has built much of this for itself. Read at `c71f034`, files below `apps/api/src/`. The owner asked us to reuse it. Copy a file with its tests and a line that says where it came from.

| Its part | For us | Work |
|---|---|---|
| Prices of ad places, seasons, second-price bids, signed view tokens: `promotions/ads-math.ts`, `promotions/promotion-math.ts` | `advertising` | Little: almost no ties to the rest |
| Which views count, and staff never do: `promotions/ad-traffic.ts` | `advertising` | Some |
| Bookings with a review by staff: `promotions/ads.service.ts`, `promotions/promotion.service.ts` | `advertising` | Much: tied to its posts, accounts and wallet. Take the rules, write the code anew |
| An account book that only grows, each entry once: `wallet/wallet-ledger.ts` | Advertisers' prepaid money, if the owner wants it | Little |
| Revenue from checked payments only, with test money and staff apart: `commerce/revenue.ts` | `insight` | Take the rules. It says itself that costs are not recorded, so profit is new |
| Questions, answers and their end date: `surveys/surveys.ts` | `engagement` | Some |
| Alarms, and a log without personal data: `alerts/watch.ts`, `observability.ts` | `platform` | Little |
| Jobs with a lease: `worker.ts` | Not copied | Ours are simpler: our jobs only touch the database or make one short call |

## Running it

It needs no server of its own. `deploy/dashboard.yml` has it beside the dashboard, in the dashboard's own image, with a database and a login of its own in the dashboard's Postgres, and copies of its own. **It is absent until somebody sets `COMPOSE_PROFILES`** ([how to switch it on](../runbooks/HOSTING.md#the-back-end-beside-the-dashboard)). Rehearsed with the real images on 27 December 2026, on no server yet. It goes to staging next, for the day totals only.

[`backend/README.md`](../../backend/README.md). The service does its worker's jobs in the same process with `WORKER=inside`. When there is much work, run `dist/worker.js` as a second one and leave that setting out. In the rehearsal it used about 41 MB after a few requests, with a limit of 256 MB. It adds 33 MB to the image.
