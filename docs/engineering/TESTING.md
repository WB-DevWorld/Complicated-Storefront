# Testing

What each test proves, how to run it, and what nobody has tested. What must pass before a shop opens is in [pass marks](../plan/PASS-MARKS.md).

## The suites

Build first for those marked **B**: `ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build`. Run them one after the other, because they share ports.

| Command | | Proves | Against |
|---|---|---|---|
| `pnpm typecheck` | | Types, and every word in both languages | |
| `pnpm test` | | Rules: shops, addresses, prices, cookies, search data, settings | Nothing outside |
| `pnpm test:web` | B | A whole order, sign-in and accounts, settings from a dashboard | Pretend Medusa, Paystack and AccessLobby |
| `pnpm test:seo` | B | The shop read as a search engine reads it | Pretend Medusa |
| `pnpm test:catalogue` | B | Lists, filters, product page | same |
| `pnpm test:reviews` | B | Writing a review, its approval and its stars, also without scripts, with axe | Pretend Medusa and dashboard |
| `pnpm test:measure` | B | Each step from a visit to an order counts once, in a real browser, and nothing sent tells who it was | same |
| `pnpm test:visitors` | B | What a page view tells the visitor statistics, in a real browser, and that nothing else travels | Pretend Medusa and Umami |
| `pnpm test:speed` | B | Speed limits, pictures, offline use, on a slowed Chrome | same |
| `pnpm test:access` | B | WCAG 2.2 AA with axe, an order by keyboard alone, 320 pixels wide. The main pages and the account pages of every design, menus that staff arranged, and the checkout and order of several sellers. `DESIGN=volt` runs the whole set in another design | same |
| `pnpm test:iphone` | B | The engine of the iPhone's browser | same |
| `pnpm test:firefox` | B | The iPhone's tests and the main file of `test:access` in Firefox, with a whole order by keyboard. [Every night](../../.github/workflows/firefox.yml), not in pull requests | same |
| `tests/real/medusa.sh <folder>`, then `pnpm test:real` | B | Orders, trade prices and accounts, lost and repeated messages around a payment, two shops on one Medusa, one payment for goods of two sellers | **CETECH Medusa's real code** with a pretend Paystack |
| `tests/cycle/run.sh <folder>` ([what it proves](../quality/WHOLE-CYCLE.md)) | B | One new product from the customers who ask for it to the delivered parcel and a refund. By hand, not on GitHub | **ERPNext, the PIM, the Bridge and CETECH Medusa with their real code**, a pretend Paystack |
| `pnpm test:everything` in `dashboard/` ([how](#everything-switched-on-together)) | B | The platform as one: two businesses open stores, sellers join a market and offer goods, one customer pays them all at once, then sending, a return, a dispute, a rating, payouts, and the same for a store of one business. Every amount is checked. By hand, not on GitHub | **CETECH Medusa's real code**, the built shop, dashboard and back end, a real Postgres, a pretend Paystack and AccessLobby |
| `pnpm test` in `dashboard/` | B | Roles, brands kept apart, publishing, the shop beside it. The form and the shop's rules agree on every setting (`dashboard/tests/settings.test.ts`, which needs no database) | A real Postgres |
| `pnpm test` in `backend/` | | The back end: areas can't reach each other's tables, jobs survive a failure, an order becomes facts without the customer, day totals count once and take exactly what the shop sends, and so do customers' requests, with one wish sent to ERPNext once. `look.test.ts` reads orders as they change, page by page. `delivery.test.ts` books, follows and calls off trips with a stand-in of Delivery HQ, or its real code under `HQ_TRIAL_URL`. `engine.test.ts` makes a store's sales channel, key and stock place, also cut off halfway, and can run [against a real Medusa](../architecture/BACK-END.md#how-something-is-made-in-medusa). `receiving.test.ts` adds a business's account at a pretend Paystack and looks for its number in every table and log. `plans.test.ts` holds a store's plan, its free days and its months. `opening.test.ts` leads a business from nothing to a store where customers can pay, also against a real Medusa. `parts.test.ts` follows orders of two sellers from the payment to the last return. `messages.test.ts` sends each email once, with several workers and one of them stopped. `partners.test.ts` and `reports.test.ts` hold the two reports. `earnings.test.ts` approves what a partner earned once, also when several press at the same time, and takes back what came back. `stock.test.ts`, `goods.test.ts` and `goods-here.test.ts` hold [what sells](../architecture/STORE-REVIEWS.md). `catalogue.test.ts` holds what a seller, the store and a shopper see of an offer, and tries to reach another business's rows. `privacy.test.ts` finds and erases [one made-up person](../architecture/ONE-PERSONS-DATA.md) in every area and nothing of another. The dashboard's `backend`, `service`, `partners`, `partner-earnings`, `profit`, `privacy`, `goods`, `sells`, `offers`, `selling-offers` and `own-products` tests run it beside the dashboard, and `partners` compares the page both ways | A real Postgres and a pretend Medusa |
| `pnpm vitest run joining` in `dashboard/` | | [A business asks to join](../architecture/ASKING-TO-JOIN.md): the switch, a yes for a seller and for a store of its own up to the link, one company however often somebody presses | The real back end, with made-up businesses |
| `pnpm vitest run opening` in `dashboard/` | | A company [opens its shop](../architecture/OPENING-A-STORE.md) in a browser, on a phone and a computer: invitation, name, account, plan, deliveries, first publish. Who may not; a suspended company; the back end away; the owner's page for plans | The built dashboard and back end, a real Postgres, a pretend Medusa and Paystack |
| `TEST_BACKEND=1 pnpm vitest run requests wants want-lines support asked-for staff-workflow tests/orders.test.ts roles referrers` in `dashboard/` | | The dashboard's own tests of [what customers ask](../architecture/BACK-END.md#how-what-customers-ask-is-switched) and of staff's orders, with the built back end keeping or asking for them. `orders-elsewhere.test.ts` compares every page of orders both ways. `dashboard/tests/service.test.ts` runs always: while the back end is away, a dashboard that must not switch, and moving what it held | Both built apps, a real Postgres, a pretend ERPNext and mail service |
| `TEST_BACKEND=1 TEST_MESSAGES=1 pnpm vitest run support` in `dashboard/` | | The same, and the back end emails staff's answers | The same |
| `node tests/release/rehearse.mjs <image>` | | A release, going back, a copy that dies | The real image, router and Worker runtime |
| `node tests/release/rehearse-dashboard.mjs <image>` | | The same for the dashboard, with its database's copies, copies that fail while the old dashboard runs on, and the back end beside it: absent, unable to start, switched on, away, off again | The real image and database |
| `node tests/release/switch-on.mjs <image>` | | [The order for switching everything on](../runbooks/SWITCHING-ON.md): from nothing to everything on, back step by step, on again and off in one go. What is off can't be opened, Medusa is only read, and nothing is lost or there twice | The dashboard's real image, databases and compose file. Medusa is a small pretend one, and nobody is signed in |
| `python3 -m unittest discover -s tests` | | The two checks of the repository find what they should | |
| `python3 scripts/check_public_safe.py`, `python3 scripts/check_docs.py` | | Nothing private; documents match | This repository |

**By hand, never in the checks:** `REDIS=<path of redis-server> pnpm test:scale one-shop`, the same with `copies` ([limits over several copies](../quality/LOAD-TESTS.md)), and, in `dashboard/`, `SHOPS=1000,5000 pnpm vitest run many-shops` ([shops loaded one at a time](../architecture/PUBLISHED-SETTINGS.md)), `pnpm test:scale` (lists and search with up to 50,000 made-up products, and what customers feel during [a flood of robots](../runbooks/HOSTING.md#too-many-requests), and by the names `pages`, `products`, `orders` and `search` [the load tests](../quality/LOAD-TESTS.md) of the whole platform with 1,000 made-up shops; always give a name, because they need the computer for themselves), `pnpm load <address>` (50 people for a minute; ask first), `pnpm seo <address>` (reads a running shop), and `tests/live/sign-in.mjs` and `tests/live/shared.mjs` (a real AccessLobby, one shop and several; they need test accounts).

The settings for `test:real` are in the job `real-medusa` of `.github/workflows/checks.yml`.

## Everything switched on together

`dashboard/tests/everything/walk.test.ts` goes the whole way in a real browser, in about three minutes. It needs Linux, `psql`, `openssl`, ports 3390, 3391, 9000 and 9922, and room for many connections in Postgres (400 is enough).

1. **Medusa** has to divide payments (request M15 in [requests to teams](../plan/REQUESTS-TO-TEAMS.md)). Until CETECH Medusa does, the walk stops at the payment and says so. Start it with `tests/real/medusa.sh <folder>`, the settings of `test:real`, and `CORE_URL=http://127.0.0.1:7291` and `CORE_QUOTE_KEY=test-only-quotes-test-only-quotes-test-only`. Their pull request 113 also wants [signed rules](../architecture/OPENING-A-STORE.md#who-gets-the-money-is-signed): `pnpm sign-key` in `backend/` makes a pair, `CORE_PUBLIC_KEYS` goes to Medusa and `CORE_SIGN_KEY` into the environment of the walk. Without the second one Medusa refuses every payment.
2. **Build** the shop (as above), then `pnpm build` in `backend/` and in `dashboard/`.
3. **Run** `TEST_DATABASE_URL=<a Postgres server> pnpm test:everything` in `dashboard/`. `CHROME` names another browser, `PICTURES=<folder>` keeps a picture of each page, and `SEEN=1` says at the end where each person stood.

Give it only a Medusa that you throw away: it withdraws that Medusa's secret keys and leaves goods and customers in it. Everything that a person does, it does on a page. Keep it so: a new step without a page is something that nobody can do. Only the days that have to pass are moved in the database. Before two o'clock UTC it leaves out the comparison with Paystack, and says so.

## Last full run

**VERIFIED** on 24 December 2026, about 10:05 Ghana time, commit `5cc54e8`, in a fresh Linux container:

| Ran here, passed | Not run here |
|---|---|
| Types, unit tests, web, seo, catalogue, access (one test skips itself unless a design is named), the Python tests, the public-safety check, the build | speed, iphone, real Medusa, the dashboard, the rehearsals, load |

The suites on the right, except load, run on GitHub. They passed for the last commits on `main` whose checks had finished by then.

## How we test

- **The path of money first:** two tabs, a closed browser, a message that comes twice, a product that sells out.
- **On the real Medusa too.** The pretend one is quick, and it has been wrong ([why](../../LESSONS_LEARNED.md#the-pretend-medusa-was-kinder-than-the-real-one)). When they differ, correct the pretend one.
- **See a new test fail once** before you trust it.
- **Wait for a state, not for seconds.**
- **Repair a flaky test, never skip it.** A limit changes only with a reason in the pull request.
- **Two made-up brands** in `config/test.json`: one under a path with a website in front, one on its own host name. A new feature should work for both.

## What nobody has tested

| Not tested | What it needs |
|---|---|
| The real Paystack | Test keys on staging |
| A real AccessLobby sign-in, for customers and for staff | A registration and test accounts |
| Real phones: installing, offline, speed | [A list for people](../quality/PHONES-AND-SCREEN-READERS.md), a phone and the staging address |
| A person with a screen reader | That person, on staging, and [the list](../quality/PHONES-AND-SCREEN-READERS.md) |
| Load and going back on the real server; Cloudflare's Worker on the live website | A quiet hour on staging; the owner's yes |
| French words, read by a French speaker | That person |
| An attack by an outside tester | A decision and a budget |
| Percentage of code covered | **UNKNOWN**, not measured. We judge by the paths above |
