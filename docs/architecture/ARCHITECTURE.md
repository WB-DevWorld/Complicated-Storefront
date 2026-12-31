# Architecture

How the platform fits together. **VERIFIED** against the code on 24 December 2026 at `ea10edc`. Details of one part are in that part's own page, linked below. The exact names are in [data and interfaces](DATA-AND-INTERFACES.md), and the reasons in [decisions](../decisions/README.md).

## The whole picture

```mermaid
flowchart LR
  C[Customer's browser] --> W[Cloudflare Worker<br/>edge/]
  W -->|/intl and below| S[Shop<br/>Next.js, src/]
  W -->|everything else| WP[Existing website]
  S -->|products, baskets, orders| M[Medusa]
  S -->|who is this?| A[AccessLobby]
  S -->|settings, every 15 s| D[Operator dashboard<br/>Payload, dashboard/]
  D --> P[(Its own Postgres)]
  Staff --> D
  D -->|staff sign-in| A
  D -.->|a brand's own orders, only read, off| M
  B[Commerce Bridge] --> M
  E[ERPNext: prices, stock] --> B
  I[PIM: texts, pictures] --> B
  M --> PS[Paystack]
  M -->|orders| B
  S -.->|a business asks for trade prices, off| E
```

Three programs are in this repository:

| Program | Folder | Stores | If it is down |
|---|---|---|---|
| **The shop** | `src/` | Nothing that lasts. Signed cookies in the browser, short-lived answers in memory | Customers see "Back in a moment" from the Worker |
| **The dashboard** | `dashboard/` | Shops, pages, pictures and staff, in its own database. Shows a brand [its own orders](BRAND-ORDERS.md) from Medusa | The shops go on with their last settings |
| **The Worker** | `edge/` | Nothing | `/intl` is away. The website beside it is not touched when the switch is off |

A fourth, [the back end](BACK-END.md) in `backend/`, is built but on no server. The dashboard can leave each part of its work to it, one part at a time ([the order](../runbooks/SWITCHING-ON.md)). All are switched off.

## Technology

| Part | Choice |
|---|---|
| Language | TypeScript, on Node 22 |
| Web framework | Next.js 16 with React 19, pages drawn on the server |
| Rules for data | zod, for every shop record and every answer that isn't ours |
| Styles | Plain CSS with variables. No CSS framework |
| Dashboard | Payload 3 on Postgres 16 |
| Tests | Vitest, Playwright's browser driver, axe-core |
| Packages | pnpm 10, versions fixed in lock files |
| Hosting | Docker images on GitHub's registry, run by Dokploy behind Traefik |
| Front | A Cloudflare Worker |

The shop has seven packages at run time (`package.json`). A new one needs a reason in its pull request.

## Inside the shop

```mermaid
flowchart TB
  R[Request] --> PX["src/proxy.ts<br/>which shop? allowed? security policy"]
  PX --> PG["src/app/s/…<br/>pages and form addresses"]
  PG --> WH["where() in src/lib/page.ts<br/>shop, country, language"]
  PG --> CP[src/components<br/>and one design]
  PG --> CAT[src/lib/catalogue.ts<br/>lists, filters, brands]
  PG --> SEO[src/seo<br/>titles, data, sitemaps]
  PG --> AU[src/auth<br/>sign-in, accounts]
  CAT --> K[src/lib/keep.ts<br/>short memory]
  K --> MD[src/lib/medusa.ts<br/>the only way to Medusa]
  AU --> MD
  ST[src/lib/settle.ts<br/>baskets and payment] --> MD
  PG --> ST
```

Who owns which folder: [areas and owners](AREAS-AND-OWNERS.md). The folders `src/settings` (what a record may hold) and `src/text` (words in English and French) have one file for each area.

## The way of a page

1. The Worker passes `/intl/...` on, with the edge key and the visitor's address.
2. `src/proxy.ts` finds the shop by host name and path. A request without the edge key goes to the public address. It adds a security policy with a new nonce.
3. The page asks `where()` for the shop, country and language. An unknown country or language is a 404.
4. Products come through `src/lib/keep.ts`. An answer is new for a while, is then renewed in the background, and is never used past a limit: 30 and 60 seconds for prices, 5 and 60 minutes for lists. What nobody asked for longest makes room when half of the process's memory is used ([measured](../quality/LOAD-TESTS.md)).
5. The page is drawn with the shop's design. Scripts and styles come from the app's own address.

Pages work without scripts. Scripts add search while typing, quick view and the like.

## The way of an order

```mermaid
sequenceDiagram
  participant C as Customer
  participant S as Shop
  participant M as Medusa
  participant P as Paystack
  C->>S: Add to basket
  S->>M: Make or change the cart
  C->>S: Address, delivery
  C->>S: Pay
  S->>M: Look up every price again
  S->>S: Seller, country and total still right?
  S->>M: Start the payment
  S-->>C: To the payment page
  C->>P: Pays
  P->>M: Message: paid
  C->>S: Comes back (or doesn't)
  S->>M: Finish this cart
  M-->>S: The order, or "not paid"
  S-->>C: Order page, or "we are checking"
```

- **The return proves nothing.** The shop always asks Medusa.
- **A basket at the payment page never changes.** Further shopping happens in a copy.
- **A basket has one line for each variant,** and our server never sends `metadata` with a line. Medusa checks the stock line by line. A basket that has two all the same is copied into one before it is changed or paid (`src/lib/settle.ts`).
- **When Medusa refuses to start a payment, its `code` decides what the customer sees, never the words of its message.** `total_changed`: the payment step with the new total. `no_price` and `insufficient_inventory`: the basket, which names the line without a price. `no_delivery`: the delivery step. The list is `errorCode` and `stepFor` in `src/lib/page.ts`. Medusa says `total_changed` only once, so `startPayment` also compares the amount of the payment with the total the customer saw, and shows the new total first when they differ.
- **Medusa makes one order for one basket,** however often it is asked.
- If the customer never returns, Paystack's own message to Medusa makes the order.

The basket's number is in a signed cookie for that shop and country. Prices, stock and totals are always Medusa's. Where people stop on this way can be counted without personal data: [measuring](MEASURING.md).

## The way of a setting

Staff save a draft, look at it on a preview address, and publish. The shop asks the dashboard every 15 seconds, checks each record against its rules, and refuses a bad one alone. Payment, sign-in and connections follow the dashboard only for shops named on the server. More: [published settings](PUBLISHED-SETTINGS.md).

## The way of a release

A green commit on `main` becomes one image for staging and one for production. A rehearsal runs with the real image, then the branch `deploy-staging` moves and the server follows it. Two copies run, and the newest healthy one gets the visitors. Production is started by hand, with the owner's yes. More: [hosting](../runbooks/HOSTING.md).

## What keeps brands apart

| Risk | Wall |
|---|---|
| One brand's basket used in another shop | Cookies are signed with the shop, the purpose and the country |
| One brand's answers shown in another | Every kept answer has the shop in its key |
| Staff of one brand changing another | Access rules in the dashboard, tested |
| A brand's name in the code | A unit test fails |
| A record that points at another's keys | Names of keys must end in a fixed way, each in its own place |

## Limits of this design

- Kept answers live in each copy's memory. The limits for visitors do too, unless [all copies share a store for them](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts).
- The shop reads the whole list of products into memory for filters and search. It was tried with 3,800 real products, and measured with up to 50,000 made-up ones: [the numbers](PHONES-SPEED-PICTURES.md#with-many-products).
- A change in the dashboard shows after up to 15 seconds, and a price after up to a minute.
- A new language needs code, because the words are in `src/text`.
