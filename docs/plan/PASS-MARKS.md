# When a shop is ready for customers

A shop opens only when every line has a pass and proof. "Automatic" means we don't merge a change while it fails.

| Area | Pass mark | How it is checked | Now |
|---|---|---|---|
| Orders | A paid basket makes exactly one order. An unpaid one, or one paid with another amount, makes none. | Automatic, against CETECH Medusa's real code with a pretend Paystack | Pass |
| Late payment | A payment made after the basket was changed still makes its order, even if the customer never returns | Automatic, same place | Pass |
| Prices | Page, basket, payment and order agree at each quantity price | Automatic, same place | Pass |
| Real payment | A test-mode order on staging, then one real order paid and refunded | By hand, with the owner | Not started: needs test keys on staging |
| Order in ERPNext | The order reaches ERPNext with the right company, tax and total | By hand, with the Bridge team | Not started. Staging is online since 24 December |
| Privacy | Nobody sees another person's basket, order or account | Automatic | Pass for baskets and orders. Accounts pass too, with a pretend AccessLobby (`tests/web/account.test.ts`) and with the real staging one (24 December 2026). They are on in the staging shop only |
| Security | No known high-risk dependency. Forms from other sites refused. Only the shop's own scripts run. No secret in the browser. | Automatic | Pass; an outside test has not been done |
| Speed | Google's "good" for three in four visits: LCP 2.5 s, INP 200 ms, CLS 0.1 | A phone-speed test on each change, then real visits | Pass on a test machine, for the home page, a product, a category and search (`tests/speed`). Real visits: not measured |
| Search | Every indexed page has one address, a title, a description, country and language links, and valid product data that matches the page | Automatic | Partly |
| Access | WCAG 2.2 AA: no failures in the automatic check, and the whole order done by keyboard and with a screen reader | Automatic, then by hand | Automatic part passes: the shop, basket, checkout and order pages, on a phone and a desktop, in English and one page in French, an order by keyboard alone, and no sideways scrolling at 320 pixels. Since 24 December 2026 also sign-in, the account, orders, one order and addresses, in every design, from signing in to signing out by keyboard alone (`tests/access`). Not covered: the shop's own pages. **A person with a screen reader has not tried it** |
| Offline | Pages already seen open without a connection. Basket, payment and account never come from a saved copy. | Automatic, then by hand on a real Android phone and iPhone | Automatic part: pass. Real phones need the server |
| Load | 50 people browsing at once, 95% of pages under 1 second, no errors | By hand on the real server: `pnpm load <shop address>` | On the staging server, 24 December 10:45 UTC, gentler than `pnpm load` (up to 50 people, 10 seconds between pages, 6 products): 95% within 0.31 s, no errors. Not yet at `pnpm load`'s pace or with a full catalogue there. On a test machine with 3,800 pretend products: 95% within 0.25 s, no errors (24 December) |
| Recovery | The previous version is back within 10 minutes | By hand on staging, with the workflow "Practise going back on staging" | **Passed on staging, 24 December, 14:18 UTC:** back in 13 seconds, and the newest version on again after that. The version before still runs beside the newest, so nothing has to start. Production: not started |
