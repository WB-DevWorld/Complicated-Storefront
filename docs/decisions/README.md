# Decisions

The choices that shape this project, why they were made, and what else was looked at. **VERIFIED** from pull requests, code and the owner's messages on 24 December 2026, unless a line says otherwise.

**Status:** *decided* by the owner · *chosen* by the builders, and the owner may change it · *proposed*, waiting · *replaced*.

## Write a new one

When a choice would be costly to turn back, or somebody will ask "why?": add a file `docs/decisions/<short-name>.md` from the pattern below, a row in the table under its subject, and a row in [the index](../../PROJECT_KNOWLEDGE_INDEX.md). One file for each, so that two people never edit the same one. The rows below came from work done before this page existed, so they stay as rows.

```markdown
# <The decision in one sentence>
Status and date · who decided
**Context.** What made a choice necessary.
**Decision.** What we do.
**Looked at instead.** Each one, and why not.
**What follows.** Good and bad, and what would make us think again.
**Evidence.** Pull request, test, or document.
```

## The product

| Decision | Status | Why | Looked at instead | Evidence |
|---|---|---|---|---|
| One platform for many brands. A shop is a record, never code | Decided, 23 Dec | New brands without a new website | A shop for CETECH alone; a copy of the app for each brand | PR 2, `src/lib/config.ts` |
| The first shop is at `cetechbpa.com/intl`, hosted at `intl.cetechbpa.com` | Decided, 23 Dec | Keeps the standing in search that the existing website has | A host name of its own: simpler for cookies and robots.txt, but starts from nothing | [Hosting](../runbooks/HOSTING.md#cetechbpacomintl), [lesson](../../LESSONS_LEARNED.md#a-shop-that-shares-its-host-name-with-another-website) |
| Full retail with quantity prices and online checkout, from the first day | Decided, 24 Dec. Replaces beginning with quotes | The owner wants a selling shop | Quotes first, payment later | [Requests](../plan/REQUESTS-TO-TEAMS.md) |
| Customers return to the shop they came from after paying | Decided, 24 Dec | Another brand's page after payment looks like fraud | One shared return page: kept only as a fallback | Request M1, PR 28 |
| Every country gets its own version. No general "international" shop | Decided, 24 Dec | Prices, delivery and rules differ | One dollar shop for all | `src/lib/countries.ts` |
| This shop asks for region, town and area before it shows a delivery price, the same as the WooCommerce shops | Decided, 31 Dec. Replaces showing the choices of the whole country first. Not built | Both shops work alike, and a town or area can get its own price later | Keeping it as it is | [Places](../architecture/DELIVERY-CHOICES.md#places-what-is-agreed-with-the-other-teams) |
| Places travel as plain words, with one optional shared ID beside them; the area first in the second address line | Decided, 31 Dec: the owner's yes to the ID, told by the Matlao team, work after the opening. The details are agreed between the teams. Not built | A rider reads words, and two spellings of one town can't be counted | A list of our own; an ID in place of the words | [Places](../architecture/DELIVERY-CHOICES.md#places-what-is-agreed-with-the-other-teams) |
| Any kind of product may be sold, but only in a shop that can sell it honestly | Agreed between all teams, 24 Dec. Waits for the owner's yes to begin | A used phone would look new in a shop that shows no condition | A page for each kind; a second list of kinds here | [The record](every-kind-of-product.md) |
| The product and commerce system we would build from the ground up: lasting ids, one writer for each fact, a source on every value, offers apart from products, copies that can be rebuilt | Proposed, 24 Dec. Debated by all teams, some points still disputed. Waits for the owner | What can't be repaired later must be right first. The rest waits for a number | One master for everything; the full platform at once; building only for today | [The record](product-and-commerce-architecture.md), [the target](../architecture/PRODUCT-AND-COMMERCE-SYSTEM.md) |
| CETECH's sales team approves a business for trade prices, in ERPNext | Decided, 24 Dec | The approval belongs to the seller | Approval in the shop, or by AccessLobby | [Requests, part 8](../plan/REQUESTS-TO-TEAMS.md#8-trade-prices-for-business-customers) |
| Old customers and orders stay in the earlier shop; the new one links to them | Chosen, 24 Dec | Nothing private is copied, nobody is matched by email | Copying accounts and orders | PR 59 |

## The build

| Decision | Status | Why | Looked at instead | Evidence |
|---|---|---|---|---|
| Next.js with pages drawn on the server | Decided, 23 Dec | Search, speed on slow phones, one app for many host names | Matlao's web app and Medusa's starters: each built for one shop | [What we reuse](../architecture/REUSE.md) |
| Medusa's store API as it is. The shop never works out a price or a total | Chosen | One owner for each fact. A total worked out twice will differ once | Our own price rules | `src/lib/medusa.ts` |
| No database in the shop | Chosen | Nothing to back up, nothing to leak, any copy can answer | Redis or Postgres for baskets and kept answers | `src/lib/session.ts`, `src/lib/keep.ts` |
| A shared store only for counts that may be lost, and never needed to sell | Chosen, 28 Dec. Built, set on no server | Limits for visitors must hold with many copies, and a store that is away must not close the shop | Counting only in each copy: too loose with many. Refusing visitors while the store is away: a small fault would close every shop. Cloudflare alone: it can't count by order or email | [Whom a limit counts](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts), `tests/scale/copies.test.ts` |
| A basket is never changed after it went to payment | Chosen | Money without an order is the worst fault a shop can have | Locking the basket: the customer would be stuck | PR 18, [lesson](../../LESSONS_LEARNED.md#a-customer-can-pay-for-a-basket-that-has-changed) |
| Every form works without scripts | Chosen | Weak phones and networks. It also makes the checkout easier to test | An app drawn in the browser | [Rule 5](../architecture/AREAS-AND-OWNERS.md#rules-between-areas) |
| Every theme is its own design system, with its own settings, on one shared commerce foundation | Decided, 24 Dec. Begun with the product page | Trades differ in how people shop, not only in colour | One shop with many skins; themes that inherit; an app for each brand | [Independent themes](independent-themes.md) |
| A design is one stylesheet, with a few parts of its own | Replaced, 24 Dec, by the row above. In use until the themes take over | Brands differ in look, never in how checkout works | A theme with its own pages for each brand | [Designs](../architecture/DESIGNS.md), PR 45 |
| Other shops' designs are for ideas only. No code, pictures or words are copied | Chosen | Licences, and this repository is public | Buying and adapting a theme | [Designs](../architecture/DESIGNS.md#rules-for-a-design) |
| Kept answers in memory, prices for about 30 seconds | Chosen | The lists must be fast, and a price must follow ERPNext within about a minute | Asking Medusa each time; a shared cache server | PR 44, `src/lib/keep.ts` |
| One Umami, on the company's own server, counts visitors for all its sites. The shop's server passes on a shortened page view | Decided by the owner, 24 Dec. Built, not switched on | Free, no cookie, the data stays with the company, and sites can be compared | An outside service: follows people. A counter for each site: several to look after. Umami's own script in the page: tells whole addresses, and orders have theirs | [Visitor statistics](../architecture/VISITORS.md) |
| Exchange rates only for "about" amounts. ERPNext's own rate wins | Chosen | What is charged and what is in the books must agree | Prices worked out from a rate | `src/lib/rates.ts` |
| Count visits and orders ourselves, on the server, as totals of a day | Chosen, 24 Dec | No cookie, no banner, no data given to others, nothing more to load on a slow phone | Google Analytics or a hosted service: follows people, needs consent. A counter in the browser: easy to block | [Measuring](../architecture/MEASURING.md) |
| One core for both kinds of store: single brands, and marketplaces with several sellers. A single-brand store is a store with one seller, made by the system | Chosen, 28 Dec, as the working direction after the owner ordered building to start. The owner may change it | One foundation for both; a single brand never meets marketplace functions | Single-brand stores alone first; only our own companies as sellers | [Stores and sellers](../architecture/STORES-AND-SELLERS.md) |
| Our own business logic gets one home, a NestJS modular monolith. The shop draws pages, the dashboard edits, Medusa sells, ERPNext keeps the books | Chosen, 26 Dec, after the owner asked again. Moves one piece at a time | The dashboard was becoming a second back end, and moving is cheapest before the opening | NestJS for new features only; everything in Payload; everything in NestJS | [The record](nestjs-back-end.md) |
| New growth features get a NestJS service of their own; the shop, Medusa and the dashboard stay | Replaced, 26 Dec, by the row above | Lasting jobs, money facts and a door for partners have no home today | Everything into the dashboard, into Medusa or into NestJS | [The record](nestjs-for-growth.md) |

## Sign-in and staff

| Decision | Status | Why | Looked at instead | Evidence |
|---|---|---|---|---|
| Customers sign in through AccessLobby | Decided, 23 Dec | One account for all the owner's sites. No passwords here | Medusa's own accounts | [Sign-in](../architecture/SIGN-IN.md) |
| AccessLobby's kit is copied unchanged, and fitted from outside | Chosen | Their fixes can be taken over by copying again | Changing it here, or writing our own | PR 20, [the kit](../../src/auth/kit/README.md) |
| Every shop has its own registration at AccessLobby, and AccessLobby reviews each | Decided by AccessLobby's owner, 28 Dec | Each address is proven, and a person looks at each shop. Stores of outside companies sell to guests only, for now | One door of the platform for all shops, built and taken out again | [The record](sign-in-door.md) |
| People are matched by their AccessLobby number, never by email | Chosen | An email can change hands | Matching by email | PR 20 |
| The dashboard is built on Payload, with its own database | Chosen | Drafts, versions, translations and access rules were there already | Medusa's admin, Matlao's admin, writing our own | [Why Payload](../../dashboard/README.md#why-payload), PR 29 |
| The dashboard can't open payment, sign-in or connections by itself | Chosen | A fault or a stolen staff account must not redirect money | Trusting the dashboard fully | [Published settings](../architecture/PUBLISHED-SETTINGS.md) |

## Running it

| Decision | Status | Why | Looked at instead | Evidence |
|---|---|---|---|---|
| The owner's existing Dokploy servers | Chosen, waits for the owner's set-up | No new supplier, near Medusa | A new hosting service | PR 27 |
| Two copies, the newest healthy one answers | Chosen | A bad release never takes over | Replacing the running copy | `deploy/compose.yml` |
| A Cloudflare Worker for `/intl` | Chosen, waits for the owner | The rule for it needs a dearer plan. A Worker can also show a waiting page | A rule in Cloudflare; WordPress passing requests on | [Hosting](../runbooks/HOSTING.md#cetechbpacomintl) |
| Staging releases by itself, production by hand with the owner's yes | Chosen | Fast where nobody is hurt, careful where they are | Everything by hand; everything automatic | `.github/workflows/release-production.yml` |
| The dashboard has no public address until a real staff sign-in is tested | Chosen. Met on 26 December 2026: tested, then opened on staging | It can change what customers see | Opening it behind a password | [Hosting](../runbooks/HOSTING.md#the-operator-dashboard) |

## How we work

| Decision | Status | Why | Looked at instead | Evidence |
|---|---|---|---|---|
| The repository is public, so nothing private is written in it | Decided | | | [AGENTS.md](../../AGENTS.md), rule 3 |
| Merge each piece as soon as its checks pass; money and sign-in wait for the owner | Decided, 24 Dec | Many people build at the same time | One large merge at the end | [Merging, asking and reporting](../../DOCUMENTATION_MAINTENANCE.md#merging-asking-and-reporting) |
| Documents change in the same pull request as the code | Decided, 24 Dec | | A documentation day later | [The rules](../../DOCUMENTATION_MAINTENANCE.md) |

## Still open

| Question | Who decides |
|---|---|
| Licence of this repository | The owner |
| How customers outside Ghana pay, and in which money the card is charged (M6) | The owner |
| Delivery outside Ghana: countries, prices, duty (D2) | The owner, with the Delivery Engine's team |
| Whether a trade account is one person or a business with several buyers | The owner, with the teams |
| Which service sends emails and texts about orders | The owner, with Medusa's team |
