# History

Taken from the commits and pull requests of this repository. **VERIFIED** on 24 December 2026 at `ea10edc`. Times are Ghana time (UTC). This page tells the main steps. The full record is the [list of merged pull requests](https://github.com/WB-DevWorld/Complicated-Storefront/pulls?q=is%3Apr+is%3Amerged).

## 23 December 2026: purpose

| Time | What |
|---|---|
| 22:33 | First commit |
| 22:36 | Working rules, a status page and the public-safety check (PR 1) |
| 22:48 | The purpose was written down: one platform for many brands (PR 2) |
| 23:41 | The public address was settled: a path of an existing website |
| 23:52 to 00:15 | Eight teams sent their lessons, now [under one index](../lessons/README.md) (PRs 3 to 11) |

## 24 December 2026: from nothing to a shop on staging

| Time | What | Pull requests |
|---|---|---|
| 01:17 | The owner asked for full retail by 26 December. Each team was told what the shop needs | 12 |
| 01:47 | First working shop: countries, quantity prices, basket, checkout, orders | 14 |
| 01:51 to 02:18 | Categories, filters, security policy, search data, pictures, offline app, speed checks, shop pages | 15, 16, 17, 21, 22, 23 |
| 02:19 | A payment is never lost when the basket changes. Orders tested on the real Medusa | 18 |
| 02:27 | Sign-in and accounts, switched off | 20 |
| 02:48 | Settings can be published without a restart | 25 |
| 03:34 | Images, releases, the way back and the `/intl` switch | 27 |
| 03:38 | The operator dashboard | 29 |
| 08:14 to 08:42 | Whole orders on the newest Medusa, accessibility checks, the iPhone's engine, a design for each shop, better search, pictures and front pages by staff | 37, 41, 45, 46, 48, 49 |
| 08:39 to 09:35 | More designs: books, furniture, electronics | 50, 53, 55 |
| 08:53 | The right seller for each product, ERPNext's own rate, and only what may travel is sold abroad | 44 |
| 09:09 | Approved businesses see their own prices, switched off | 60 |
| 09:33 to 10:03 | Buying from lists, saving, comparing, quick order, brand pages, a closer checkout | 57, 65, 66, 64, 71 |
| 10:16 | The shop is online on staging, with real CETECH products | |
| 10:30 | The first full review of all documents, and this knowledge base | 78, 81 |
| 10:41, 10:50 | The beauty design, and a form for businesses to ask for trade prices, switched off | 52, 76 |
| 11:00 | Pictures kept for offline use, and corrections to the offline app arrive at once | 80 |
| 11:43 | The pottery design, and accessibility checks for every design | 51 |
| 11:48 | Checks start only when a change needs them. The first visitor test on staging | 87 |

## Turning points

1. **From one shop to a platform** (23 December, 22:48). Everything after it follows from "no brand in the code".
2. **From quotes to a full shop** (24 December, 01:09). The first plan was to begin with requests for a quote. The owner asked for prices, checkout and orders instead.
3. **From a pretend Medusa to the real one in the checks** (24 December, 02:19). It has found faults that nothing else did.
4. **Built, but waiting for a server.** By 08:15 the releases were ready, and the set-up needed the owner's accounts. Two hours later staging answered.

## Not known

- **UNKNOWN:** how the shop behaves with real customers, under full load and with the full catalogue on the real server, and with the real Paystack.
- Earlier plans outside this repository are not described here.
