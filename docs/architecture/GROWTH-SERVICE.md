# The growth service

Where marketing, affiliates, advertising, loyalty, content income and profit figures are built, and the rules that keep them apart. Why it exists: [the decision](../decisions/nestjs-for-growth.md).

**State, 26 December 2026.** Built and tested on one computer and in GitHub's checks: the foundation (`platform`) and the first area (`sales`). **Not deployed, and nothing uses it.** Tested with a real Postgres and a pretend Medusa, never with the real one. Every other area below is planned.

## The whole picture

```mermaid
flowchart LR
  C[Customers, partners, advertisers] --> S[Shop<br/>Next.js]
  Staff --> D[Dashboard<br/>Payload]
  S -->|what it needs, never waits long| G[Growth service<br/>NestJS]
  D -->|staff screens ask it| G
  G --> P[(Its own Postgres<br/>one schema for each area)]
  W[Its worker<br/>same code] --> P
  M[Medusa: baskets, orders, promotions] -->|signed notice: an order changed| G
  W -->|reads that order again| M
  W -.->|costs, commission owed, points: planned| E[ERPNext: books]
```

- **The shop and the dashboard stay the only screens.** The service has no pages of its own.
- **The shop never needs it to sell.** When it is away, a banner or a poll is missing and the checkout is not.

## Who owns which fact

| Fact | Owner | The growth service |
|---|---|---|
| Orders, payments, refunds, discounts | Medusa | Keeps a copy of the amounts to count with, without the customer |
| Costs, books, invoices, commission owed and paid, points | ERPNext | Reads them. Hands over what should be booked |
| Products, texts, pictures, stock | PIM and ERPNext, through Medusa | Keeps only their numbers |
| Who a person is | AccessLobby | Keeps only AccessLobby's number |
| Shops, staff, roles, articles | The dashboard | Asks it |
| Campaigns and what was spent on them, clicks, claims, bookings, entries, votes | **The growth service** | |

## The areas

| Area | Owns | May use | State |
|---|---|---|---|
| `platform` | Database, jobs, events, amounts, health. Later: sign-in of staff and services, history | Nothing | Built, without sign-in and history |
| `sales` | What Medusa says about orders. The only area that talks to Medusa | `platform` | Built |
| `marketing` | Campaigns, spending, leads, groups of customers, sending through outside services | `sales` | Planned |
| `partners` | Affiliates, referrals, influencers: codes, claims, approval, the list to pay out | `sales` | Planned |
| `advertising` | Advertisers, places, bookings, views and clicks, what to bill | `platform` only | Planned |
| `engagement` | Contests, giveaways, polls, surveys, rewards. Points themselves stay in ERPNext | `sales` | Planned |
| `content` | Sponsored and paid content, memberships: terms and ends. The texts stay in the dashboard | `sales`, `advertising` | Planned |
| `insight` | Revenue generated, revenue attributed, profit. Reads from all, and nothing reads from it | All others | Planned, first after the opening |

They were agreed with the thread that plans growth. An area is made when its first feature is built, never empty in advance.

**Three figures that are never mixed.** Generated: what customers paid, less refunds. Attributed: the part of it that a campaign or partner is credited with, by a named rule. An order can carry both a referral code and a campaign. The profit report credits it once, to the newer of the two, so attributed revenue never exceeds generated. Profit: generated, less the costs that are known, with the unknown ones named. An area can say what it knows; only `insight` puts them side by side.

## Rules, and what enforces them

| Rule | Enforced by |
|---|---|
| An area reaches only its own tables | Postgres: each transaction runs with the area's own role. `growth/tests/platform.test.ts` tries to break it |
| An area uses another only through its `index.ts`, and only if the list allows it | `growth/tests/areas.test.ts` |
| No circles between areas | The same test |
| When the other area must act, say an event; when you need an answer, ask its service | Review |
| An event is stored in the same transaction as the change it tells of | `Events.say` takes the transaction |
| What a listener writes happens once. What it does outside may happen twice, so it carries a key | The worker finishes the job in the listener's own transaction. Outside effects: review |
| Amounts are whole minor units beside a currency. Two currencies are never added | `minorOf` in `growth/src/platform/money.ts`; the sums: review |
| No name, email, phone or address without a written reason | `sales` never asks Medusa for them, and a test checks |
| A message from outside is only a hint. The source is asked again | `sales` |
| A database step that has run is never changed | `growth/src/migrate.ts` compares a fingerprint |

**Limits of the roles.** They catch mistakes, not an attacker inside the program: the program's login may take on every area's role.

## How an order arrives

1. Medusa sends a signed notice with the order's id. It is kept once, together with a job, and answered.
2. The worker reads the order from Medusa as it is now, so notices may come late, twice or in the wrong order.
3. It writes the amounts and says `orderChanged`. Each listening area gets a job of its own.
4. When something fails, the job waits and tries again, 16 times over about 38 hours. Then it waits for a person, and `/healthz` counts it.

**Missing before it can be used:** a nightly look at Medusa for notices that never came; and a second address for notices, because Medusa today sends them to the Bridge only.

## The way there

Each step is one or more small pull requests. The old way stays until the new one shows the same numbers, and a setting switches between them.

| Step | What | When | How to go back |
|---|---|---|---|
| 0 | The foundation: `platform` and `sales` | Built | Delete the folder |
| 1 | Hosting on staging: service, worker, database, nightly copy. The nightly look at Medusa | After the first paid orders | Take it off the server. Nothing uses it |
| 2 | `insight` with spending in `marketing`: the profit report, shown in the dashboard. First compared by hand with Medusa and ERPNext | Then | Hide the page |
| 3 | `partners`: the dashboard's referral report asks here and no longer Medusa. Codes move, orders keep theirs | When the owner decides on rewards | The old report still works |
| 4 | Day totals of visits move from the dashboard, for attribution | With step 3 or later | They are sent to both for a while |
| 5 | `engagement`, `advertising`, `content`, one at a time | Each with its first real use | Each is off in every shop until then |

**What does not move:** the shop's checkout and pages, shop settings, texts, menus, staff and roles, reviews, customers' questions. They work, and moving them brings nothing.

**Order emails** stay where they are until Medusa sends its own.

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

[`growth/README.md`](../../growth/README.md). A server needs the service, its worker and a Postgres of its own. The service used about 100 MB at rest on 26 December 2026. A limit of 256 MB each for service and worker and 512 MB for the database is a guess to begin with.
