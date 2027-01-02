# Project knowledge index

**Start here.** Every document of this project, by subject, and where to find each decision, discovery, procedure and lesson. A document that isn't listed here fails the checks.

The project in one sentence: one installable web shop that serves many brands, where a new brand is a record and not new code. Its first shop is CETECH's. **State on 31 December 2026: on staging, not open to customers.** It opens in January 2028, together with the platform; no day is named. The state of today, with decisions, blockers and next steps, is in the living record: [the live copy](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md), or [the one on `main`](docs/status/LAUNCH-STATUS.md), which is only as new as the last merge.

## Where do I look?

| You want to | Read |
|---|---|
| Understand the project | [The project](docs/overview/PROJECT.md), then [the architecture](docs/architecture/ARCHITECTURE.md) |
| Work here for the first time | [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md), [the development guide](docs/engineering/DEVELOPMENT.md) |
| Know why something is as it is | [Decisions](docs/decisions/README.md) |
| Put it online, or go back | [Hosting](docs/runbooks/HOSTING.md) |
| Repair something that is broken | [Operations](docs/operations/OPERATIONS.md), then [hosting, "When something is wrong"](docs/runbooks/HOSTING.md#when-something-is-wrong) |
| Help a customer who has a problem, or answer the alarm at night | [When there is trouble](docs/runbooks/TROUBLE.md) |
| Open a shop for customers | [Opening the CETECH shop](docs/plan/OPENING-THE-CETECH-SHOP.md), [pass marks](docs/plan/PASS-MARKS.md) |
| Report a security problem | [SECURITY.md](SECURITY.md) |
| Take something for your own project | [For other teams](docs/lessons/FOR-OTHER-TEAMS.md) |
| See what other teams learned, or tell them something | [POII issue 446](https://github.com/WB-DevWorld/POII/issues/446), [how we do it](DOCUMENTATION_MAINTENANCE.md#learning-with-the-other-teams) |

## The project

| Document | What it holds |
|---|---|
| [README.md](README.md) | The short introduction and first commands |
| [The project](docs/overview/PROJECT.md) | Purpose, vision, scope, users, systems around it, state |
| [History](docs/overview/HISTORY.md) | What happened when, with pull requests |
| [Glossary](docs/overview/GLOSSARY.md) | Words and names used here |
| [Status](docs/status/LAUNCH-STATUS.md) | The living record. On `main` it is only as new as the last merge |
| [Readiness of the whole ecosystem](docs/status/READINESS.md) | One list for every repository: what is built, joined and tested, who owns it, what blocks it, and the way to the opening |

## Rules and ways of working

| Document | What it holds |
|---|---|
| [CLAUDE.md](CLAUDE.md) | The way in for a Claude session: what to read before significant work, and what to leave behind |
| [AGENTS.md](AGENTS.md) | The rules for everybody who works here |
| [CONTRIBUTING.md](CONTRIBUTING.md) | From an idea to a merged pull request, which starts from [the template](.github/pull_request_template.md) |
| [DOCUMENTATION_MAINTENANCE.md](DOCUMENTATION_MAINTENANCE.md) | Which document changes with which code, labels, reviews, merging and reporting |
| [Areas and owners](docs/architecture/AREAS-AND-OWNERS.md) | Who owns which files, and which system owns which fact |
| [Decisions](docs/decisions/README.md) | Every significant decision, why, and what else was looked at |
| [Independent themes](docs/decisions/independent-themes.md) | Why every theme becomes its own design system, and what was turned down |
| [Any kind of product](docs/decisions/every-kind-of-product.md) | What all teams agreed about selling every kind of product, how disagreements were settled, who does what next, and what waits for the owner |
| [One NestJS back end](docs/decisions/nestjs-back-end.md) | Which of our own code belongs in the NestJS back end, what stays in the shop, the dashboard, Medusa and ERPNext, and why |
| [No shared door for sign-in](docs/decisions/sign-in-door.md) | Turned down. Why every shop has its own registration at AccessLobby, and which stores have no customer accounts |
| [NestJS for growth](docs/decisions/nestjs-for-growth.md) | Replaced by the row above. Why new growth features got a NestJS service, and what else was looked at |
| [Product and commerce architecture](docs/decisions/product-and-commerce-architecture.md) | How all teams debated the ideal system: every decision record with its mark, who said yes, who wasn't heard, what was tried, what is still disputed, and what only the owner can decide |

## Architecture

| Document | What it holds |
|---|---|
| [Architecture](docs/architecture/ARCHITECTURE.md) | Parts, technology, diagrams, and the way of a page, an order, a setting and a release |
| [Is today's back end good enough?](docs/architecture/BACKEND-ASSESSMENT.md) | What exists, what is strong and weak, point by point, 26 December 2026 |
| [Stores and sellers](docs/architecture/STORES-AND-SELLERS.md) | What every area of the core builds on, for single-brand stores and marketplaces: records and ids, who owns them, how businesses are kept apart, parts of an order, commission |
| [The back end](docs/architecture/BACK-END.md) | The NestJS home of our own business logic: areas, who owns which fact, who may do what for a business, store or seller, rules and what enforces them, the steps there, what we copy from Matlao |
| [Receiving accounts](docs/architecture/RECEIVING-ACCOUNTS.md) | Where a store's and a seller's money goes: how an account is added and changed, what stops a thief, what must be tried first |
| [Plans](docs/architecture/PLANS.md) | What a store may use and pays for: terms, free days, limits, monthly charges, how charging is switched on |
| [Help pages](docs/architecture/HELP-PAGES.md) | Help for store owners and sellers: where it lives, how a screen leads to it, how to write a page, how it stays true |
| [Opening a store](docs/architecture/OPENING-A-STORE.md) | How an approved business opens a store without us: the steps, the rules, what is still missing |
| [A business asks to join](docs/architecture/ASKING-TO-JOIN.md) | The public page where a business asks to sell in a shop or to open its own store: who answers, limits, how long it is kept, switching it on |
| [Each seller's part of an order](docs/architecture/ORDER-PARTS.md) | Orders of several sellers: parcels, returns and refunds of each, how one payment is divided, the pages where sellers and a store's people send, take back and pay back, and what was tried on a real Medusa |
| [Buying from several sellers at once](docs/architecture/BUYING-FROM-SEVERAL-SELLERS.md) | What the customer sees: a delivery for each seller, one payment, an order seller by seller, and returns |
| [Deliveries](docs/architecture/DELIVERIES.md) | The ways of delivery each seller offers, booking and following a trip, and the contract with the Delivery Engine |
| [What each seller earned](docs/architecture/SELLER-LEDGER.md) | Dividing a payment between sellers, store and platform, commission, balances, payouts, and the nightly comparison with Paystack |
| [Offers of outside businesses](docs/architecture/OFFERS.md) | How an outside business puts a product on sale: what is kept with its source, the store's look before anything is shown, who reaches whose rows, what waits for the trial with twenty products |
| [One id for a business, in every system](docs/architecture/SHARED-IDS.md) | A proposal for AccessLobby, Medusa and ERPNext, with the answers so far: how each finds the same company in the others. Also which of our records need an organization at AccessLobby |
| [The back end's code](backend/README.md) | Starting it, testing it, adding an area |
| [Data and interfaces](docs/architecture/DATA-AND-INTERFACES.md) | Shop record, cookies, tables, addresses, Medusa calls, settings, log events |
| [Designs](docs/architecture/DESIGNS.md) | How one shop looks different from another, today |
| [Themes](docs/architecture/THEMES.md) | Where designs are going: independent design systems on one commerce foundation. Product page, home page, list pages and theme settings built, the rest planned |
| [Trust and service](docs/architecture/TRUST-AND-SERVICE.md) | Sold, viewing now, customers, same-day delivery, the store and payment marks: where each comes from. The list of product page data asked from the teams |
| [Measuring](docs/architecture/MEASURING.md) | Counting the way from a visit to an order without personal data, and switching it on |
| [The product and commerce system we would build](docs/architecture/PRODUCT-AND-COMMERCE-SYSTEM.md) | The proposed target for the next 10 to 20 years: who owns which fact, the records, offers, stock, release, channels, countries, what waits for which number, and the way there from today |
| [Product pages for every kind of product](docs/architecture/PRODUCT-KINDS.md) | What a shopper must see, choose and filter for 59 kinds of product, what our page lacks, and what we asked the other teams for |
| [A brand's own orders](docs/architecture/BRAND-ORDERS.md) | How the dashboard shows each brand its orders, customers and products and nobody else's, what stays in Medusa, and switching it on |
| [Newsletter](docs/architecture/NEWSLETTER.md) | The sign-up, our list software, setting it up and switching it on |
| [Phones, speed and pictures](docs/architecture/PHONES-SPEED-PICTURES.md) | The installed app, offline use, pictures, speed limits |
| [Published settings](docs/architecture/PUBLISHED-SETTINGS.md) | How the dashboard reaches the shop, and what it can't change |
| [Brands and their staff](docs/architecture/BRANDS-AND-STAFF.md) | Permissions and roles in each shop, inviting people, switching them off, suspending a brand, closing a shop, history, and a brand that leaves |
| [Brands' own domains](docs/architecture/DOMAINS.md) | Proving a domain, its certificate, choosing it as a shop's address, addresses from the platform, and switching it all on |
| [Search and AI answers](docs/architecture/SEARCH-AND-AI.md) | Search rules, structured data, moving from an old shop |
| [The shop's own search](docs/architecture/SHOP-SEARCH.md) | What a customer's words find, teaching it words that mean the same, and the page when nothing is found |
| [Search over all stores](docs/architecture/SEARCH-ALL-STORES.md) | One search over the platform's stores, the same thing in several stores, and a seller's own page: what is kept, how it is filled, and why it needs no search engine |
| [Sign-in and accounts](docs/architecture/SIGN-IN.md) | AccessLobby in the shop, switching it on, and asking for accounts of a new shop |
| [One account, many shops](docs/architecture/CUSTOMERS-ACROSS-SHOPS.md) | Being found by other shops, shared sign-in, and what their customers may do |
| [Discounts](docs/architecture/DISCOUNTS.md) | Before anybody makes a promotion in Medusa, or switches on discount codes |
| [Delivery choices](docs/architecture/DELIVERY-CHOICES.md) | Before changing how delivery is chosen or paid, or adding a second selling company |
| [Selling in dollars outside Ghana](docs/architecture/SELLING-ABROAD.md) | Before opening a country abroad: dollar prices, the exact amount charged, import duty, what each team owes, and what the owner still decides |
| [What sells in a shop](docs/architecture/STORE-REVIEWS.md) | Each shop's and each seller's own review of sales, stock and searches: what it shows, how stock is read, who sees what |
| [Campaigns](docs/architecture/CAMPAIGNS.md) | Following a campaign link to its order, and which link is credited |
| [Referrals, partners, points and memberships](docs/architecture/REFERRALS.md) | Following a referral link to its order, what a partner earns and who approves it, and who owns rates, points and payouts |
| [Sellers in a store](docs/architecture/SELLERS.md) | How another business comes to sell in a store: invitation, check, terms, suspension, limits, and who decides |
| [Disputes and ratings of sellers](docs/architecture/DISPUTES-AND-RATINGS.md) | What happens when a customer and a seller don't agree, who judges, when money goes back, and what buyers may say about a seller |
| [Points and memberships](docs/architecture/POINTS-AND-MEMBERSHIPS.md) | Design only: points, levels and memberships on one record in ERPNext, who keeps to each benefit, and what the owner decides |
| [Baskets and orders again](docs/architecture/BASKETS-AND-ORDERS-AGAIN.md) | Sending a basket to somebody else who pays, buying an order again, and asking to return something: what they promise, and switching it on |
| [Customer support](docs/architecture/CUSTOMER-SUPPORT.md) | A shop's help page, the dashboard's list of customers' questions and returns, answering them, who owns support and returns across the teams, and switching it on |
| [Setting up a shop](docs/architecture/SETTING-UP-A-SHOP.md) | The page that leads a new brand from a name to a public shop: its five steps, who does which, and publishing a shop with its texts at once |
| [Leading staff through the work](docs/architecture/STAFF-WORKFLOW.md) | "Your work", the steps of a question, a return, a wish and an order, whose turn it is, and what comes after |
| [Asking for what a shop doesn't have](docs/architecture/ASKED-FOR.md) | A sold-out, missing or new product: how a customer asks, how equal wishes become one line for whoever buys, "back in stock" emails, and switching it on |
| [Buying as a business](docs/architecture/BUYING-AS-A-BUSINESS.md) | Trade accounts and prices, asking for a price, invoices, credit: what is built, who decides, what is missing |
| [Mobile Money sent by hand](docs/architecture/MOBILE-MONEY-BY-HAND.md) | Orders that are made first and paid after, what the customer sees until staff confirm, and what must be decided before it is switched on |
| [Order emails](docs/architecture/ORDER-EMAILS.md) | The emails about an order: placed, ready, paid, sent, cancelled, paid back; and the private link that lets a guest follow it: what they promise, switching them on, taking it out |
| [Job lists](docs/architecture/JOB-LISTS.md) | "Paint a room" and everything it takes as one list: how it counts, what it assumes and from where, how a shop switches it on, how to add another job |
| [What we reuse](docs/architecture/REUSE.md) | What came from Medusa's starters and other teams, and what was left out |
| [Visitor statistics](docs/architecture/VISITORS.md) | What the shared Umami is told about a visit, and switching it on |
| [The dashboard](dashboard/README.md) | Staff roles, publishing, adding a shop, running it |
| [AccessLobby's kit](src/auth/kit/README.md) | Where the copied sign-in code comes from |

## Building and testing

| Document | What it holds |
|---|---|
| [Development](docs/engineering/DEVELOPMENT.md) | Set-up, settings, code style, packages, automatic checks, troubleshooting |
| [Testing](docs/engineering/TESTING.md) | What each test proves, how to run it, what nobody has tested |
| [Shopping journeys](docs/quality/JOURNEYS.md) | Which whole journeys were tried, where, with what result, and which were not |
| [Real phones and a screen reader](docs/quality/PHONES-AND-SCREEN-READERS.md) | What people have to try because no program can, step by step, and when each step has passed |
| [The whole life of a product](docs/quality/WHOLE-CYCLE.md) | From the request to buy it to delivery and refund, through every system: what was walked, who owns each step, what is missing |
| [Load tests](docs/quality/LOAD-TESTS.md) | How many pages, products, orders and searches one computer carried, measured and calculated, against the targets for January 2028, and what isn't reached |
| [Standards](docs/quality/STANDARDS.md) | Standards that matter here: state, evidence, gaps |

## Running it

| Document | What it holds |
|---|---|
| [Hosting](docs/runbooks/HOSTING.md) | Set-up, releases, the path switch, the dashboard, going back |
| [Switching everything on](docs/runbooks/SWITCHING-ON.md) | The order in which the back end's parts go on in staging, what each step needs, and the way back |
| [Sending an order](docs/runbooks/SENDING-ORDERS.md) | Steps for staff and riders, for each delivery choice, and when something goes wrong |
| [Operations](docs/operations/OPERATIONS.md) | Watching, logs, copies, recovery, incidents |
| [Support and night duty](docs/operations/SUPPORT-AND-NIGHT-DUTY.md) | The jobs that need a person before a shop opens, who is woken for what, a week on duty, and what the owner decides |
| [When there is trouble](docs/runbooks/TROUBLE.md) | Steps for each kind: the shop is away, payment, wrong prices, leaked data, a customer's or a bank's complaint, sellers; and words to send |
| [The practice day](docs/runbooks/PRACTICE-DAY.md) | One day on staging that tries people and steps before a shop opens, and when each part has passed |
| [Copies elsewhere, and a lost server](docs/operations/RECOVERY.md) | Locked copies with a second provider, how long they are kept, bringing one back. Renting a server and the bucket from code. Built, not switched on |
| [Storage](docs/operations/STORAGE.md) | What may be removed from a server, what the nightly clean-up takes, what to do after a Docker crash |
| [Security and privacy](docs/security/SECURITY-AND-PRIVACY.md) | Protections, and the personal data held |
| [One person's data](docs/architecture/ONE-PERSONS-DATA.md) | "What do you keep of me?" and "Delete my data": the page, what goes and what stays, what is done by hand, what a lawyer has to confirm |
| [SECURITY.md](SECURITY.md) | How to report a weakness |

## Plans

| Document | What it holds |
|---|---|
| [Roadmap](docs/plan/ROADMAP.md) | What comes next, and what is recommended |
| [Technical risk register](docs/plan/TECHNICAL-RISKS.md) | Risks of the architecture: how likely, how bad, what holds each back, the sign that it is happening |
| [Known issues](docs/plan/KNOWN-ISSUES.md) | Open faults, debt and risks |
| [The opening day](docs/plan/OPENING-DAY.md) | Every step to the opening in January 2028, across all teams: who, what first, how to check, how to go back |
| [Opening the CETECH shop](docs/plan/OPENING-THE-CETECH-SHOP.md) | The steps before anybody can pay |
| [Pass marks](docs/plan/PASS-MARKS.md) | What must pass before a shop opens |
| [Requests to the teams](docs/plan/REQUESTS-TO-TEAMS.md) | What we need from each team |
| [Delivery answers](docs/plan/DELIVERY-ANSWERS.md) | Delivery prices, other countries, goods that can't travel |
| [Delivery state](docs/plan/DELIVERY-STATE.md) | What works after payment: sending, pickup, messages, returns; owner, proof and gaps |
| [Medusa customer sign-in](docs/plan/MEDUSA-CUSTOMER-SIGN-IN.md) | What Medusa needed for order history |

## Lessons

| Document | What it holds |
|---|---|
| [LESSONS_LEARNED.md](LESSONS_LEARNED.md) | This project's own lessons, kept up to date |
| [For other teams](docs/lessons/FOR-OTHER-TEAMS.md) | What to reuse, what to avoid, how to start |
| [Lessons from the other teams](docs/lessons/README.md) | The eight teams' advice, with the pages below, and links to their newest |
| [What we took over](docs/lessons/TAKEN-OVER.md) | Their lessons held against this shop: changed, already right, to do |
| AccessLobby | [Lessons](docs/lessons/from-accesslobby.md), [sign-in with AccessLobby](docs/lessons/sign-in-with-accesslobby.md) |
| Delivery Engine | [Overview](docs/lessons/delivery-engine/README.md), [starting well](docs/lessons/delivery-engine/STARTING-WELL.md), [storefront lessons](docs/lessons/delivery-engine/STOREFRONT-LESSONS.md) |
| DonLoft, POII, Tool Tracker | [DonLoft](docs/lessons/from-donloft.md), [POII](docs/lessons/from-poii.md), [Tool Tracker](docs/lessons/from-tool-tracker.md) |
| ERPNext, PIM and Bridge | [Overview](docs/from-erpnext-team/README.md), [start here](docs/from-erpnext-team/START_HERE.md), [lessons](docs/from-erpnext-team/LESSONS.md), [their systems](docs/from-erpnext-team/OUR_SYSTEMS.md), [history](docs/from-erpnext-team/HISTORY.md) |
| Matlao | [Overview](docs/lessons/matlao/README.md), [building the storefront](docs/lessons/matlao/BUILDING-THE-STOREFRONT.md), [first steps](docs/lessons/matlao/FIRST-STEPS.md), [working with AI agents](docs/lessons/matlao/WORKING-WITH-AI-AGENTS.md) |
| Medusa | [Overview](docs/lessons/medusa/README.md), [before you start](docs/lessons/medusa/BEFORE_YOU_START.md), [building on this Medusa](docs/lessons/medusa/BUILDING_ON_THIS_MEDUSA.md), [general lessons](docs/lessons/medusa/GENERAL_LESSONS.md), [what happened](docs/lessons/medusa/WHAT_HAPPENED.md) |

## Technical discoveries

Facts that cost somebody time to find. The page on the right explains each.

| Discovery | Where |
|---|---|
| Medusa drops the payment session when a basket's total changes | [Lesson](LESSONS_LEARNED.md#a-customer-can-pay-for-a-basket-that-has-changed) |
| Medusa keeps the price a line was added at | [Lesson](LESSONS_LEARNED.md#an-old-basket-keeps-its-old-price) |
| Medusa checks stock line by line, not for the whole basket | [Lesson](LESSONS_LEARNED.md#packs-and-single-pieces-can-sell-the-same-stock-twice) |
| Medusa returns a product's sizes in no fixed order | [Lesson](LESSONS_LEARNED.md#the-pretend-medusa-was-kinder-than-the-real-one) |
| `variants.prices` also holds prices that aren't public | [Areas and owners, rule 7](docs/architecture/AREAS-AND-OWNERS.md#rules-between-areas) |
| Next.js answers 404 to its own rewrites when `HOSTNAME` is 127.0.0.1 | [Lesson](LESSONS_LEARNED.md#the-address-the-server-listens-on-changed-every-page-to-not-found) |
| `next dev` writes into `AGENTS.md` | [Lesson](LESSONS_LEARNED.md#a-tool-that-edits-files-you-didnt-touch) |
| Next.js bundles pages and forms apart, so a list in memory exists twice | [Lesson](LESSONS_LEARNED.md#a-shared-list-that-was-two-lists) |
| A cookie's path is not a wall between two sites on one host name | [Sign-in](docs/architecture/SIGN-IN.md#how-it-fits-together) |
| The offline worker's copies look like visitors, and an intercepted browser test hides reloads | [Measuring](docs/architecture/MEASURING.md#what-we-found-out) |
| A host header override in Cloudflare needs an Enterprise plan | [Hosting](docs/runbooks/HOSTING.md#cetechbpacomintl) |
| Cloudflare challenges addresses with `per_page` or `add-to-cart` on that website | [Hosting](docs/runbooks/HOSTING.md#cetechbpacomintl) |
| Google no longer shows question-and-answer markup, and `llms.txt` brings no clear gain | [Search and AI](docs/architecture/SEARCH-AND-AI.md#what-we-learned-from-others-and-what-we-left-out) |

## Procedures

| Procedure | Where |
|---|---|
| Start the shop on your own computer | [Development](docs/engineering/DEVELOPMENT.md#start-the-shop) |
| Release to staging and production, and go back | [Hosting](docs/runbooks/HOSTING.md#how-a-change-reaches-customers) |
| Switch the parts of the back end on or off in staging | [Switching everything on](docs/runbooks/SWITCHING-ON.md) |
| Rehearse a release | [Hosting](docs/runbooks/HOSTING.md#rehearse-it-on-your-own-computer) |
| Switch `/intl` on or off | [Hosting](docs/runbooks/HOSTING.md#cetechbpacomintl) |
| Stop payment at once | [Opening the shop](docs/plan/OPENING-THE-CETECH-SHOP.md#before-ghana-can-pay) |
| Put a copy of the dashboard's database back | [Hosting](docs/runbooks/HOSTING.md#the-operator-dashboard) |
| Pack, send, hand over and take back an order | [Sending an order](docs/runbooks/SENDING-ORDERS.md) |
| Handle an incident | [Operations](docs/operations/OPERATIONS.md#when-there-is-an-incident) |
| Switch sign-in on for a shop | [Sign-in](docs/architecture/SIGN-IN.md#switching-it-on-for-a-shop) |
| Add a shop | [Dashboard](dashboard/README.md#adding-a-shop) |
| Add a design | [Designs](docs/architecture/DESIGNS.md#adding-one) |
| Move from an old shop | [Search and AI](docs/architecture/SEARCH-AND-AI.md#moving-from-an-old-shop) |

## What we don't keep, and why

- **A changelog and release notes.** Every pull request says what changed and how it was tested, and [the history](docs/overview/HISTORY.md) sums it up. One shared list would collide with about ten people writing at once. When there are versions that customers or other teams depend on, start release notes on GitHub.
- **A disaster plan for the shop.** It is a section of [operations](docs/operations/OPERATIONS.md), because the shop itself stores almost nothing. For the databases there is [a page](docs/operations/RECOVERY.md).
- **Anything private.** This repository is public. Keys, server addresses, customer data and business figures are kept elsewhere by the owner.

## Last full review

| Date | Commit | What was done |
|---|---|---|
| 31 December 2026 | `10a1da89` | Part of a review of all systems. Every program and guide of this repository was read against its code; sentences that were no longer true were corrected. No command was run and no server was asked |
| 24 December 2026 | `ea10edc` | First version of this index. Code, documents, history, pull requests and the owner's local copy were read. The documented commands were run ([results](docs/engineering/TESTING.md#last-full-run)) |

How sure each document is: the [labels](DOCUMENTATION_MAINTENANCE.md#labels) say it where it matters.
