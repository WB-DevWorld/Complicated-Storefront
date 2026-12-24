# Roadmap

What comes next, in order. What is happening today is in [the status](../status/LAUNCH-STATUS.md), and faults are in [known issues](KNOWN-ISSUES.md). **VERIFIED** on 24 December 2026, 10:20 Ghana time, against the open pull requests.

A line leaves this page when it is merged and written down where it belongs.

## 1. Prove it on staging

Staging is online since 24 December, about 10:16, with real products. Now:

- A measured load ([how](PASS-MARKS.md)), real phones, a screen reader.
- A test-mode payment through the real Paystack.
- A real sign-in, for a customer and for staff.
- An order that reaches ERPNext with the right company, tax and total.

## 2. Open Ghana

Everything in [pass marks](PASS-MARKS.md) and [opening the shop](OPENING-THE-CETECH-SHOP.md), and:

- Messages about an order (placed, paid, sent, cancelled). No system sends any for this shop today.
- The public phone and email of the shop, a delivery page, a returns page and a privacy page.
- Somebody who is called when it breaks.

## 3. Being built now

| Work | Pull request |
|---|---|
| More of the designs, and accessibility checks for every one | [51](https://github.com/WB-DevWorld/Complicated-Storefront/pull/51), [52](https://github.com/WB-DevWorld/Complicated-Storefront/pull/52), [68](https://github.com/WB-DevWorld/Complicated-Storefront/pull/68), [69](https://github.com/WB-DevWorld/Complicated-Storefront/pull/69) |
| Short promises on the front page, by staff | [70](https://github.com/WB-DevWorld/Complicated-Storefront/pull/70) |
| Articles | [72](https://github.com/WB-DevWorld/Complicated-Storefront/pull/72) |
| Customer reviews by real buyers | [74](https://github.com/WB-DevWorld/Complicated-Storefront/pull/74) |
| Newsletter sign-up, hidden until a mail service is set | [75](https://github.com/WB-DevWorld/Complicated-Storefront/pull/75) |
| Asking for a trade account, switched off | [76](https://github.com/WB-DevWorld/Complicated-Storefront/pull/76) |

## 4. After the opening

| What | Needs |
|---|---|
| Sales outside Ghana | Dollar prices, delivery prices, weights, and a yes that goods may travel (B items in [the requests](REQUESTS-TO-TEAMS.md)) |
| Trade prices | Prices for each group from ERPNext through the Bridge (T items) |
| The dashboard online | Staging first, then a tested staff sign-in |
| Moving visitors from the earlier shop | [The five rules](../architecture/SEARCH-AND-AI.md#moving-from-an-old-shop) |
| A second real brand by settings only | A brand. It is the proof of the whole idea |
| Packs | M8 and B8 |

## 5. Recommended, not decided

**RECOMMENDED.** In order of worth for the effort. Reasons are in [standards](../quality/STANDARDS.md) and [operations](../operations/OPERATIONS.md).

| # | What | Effort |
|---|---|---|
| 1 | Lock `main` to pull requests with green checks; turn on GitHub's security scans | Minutes, by the owner |
| 2 | Alerts that reach a phone | An hour, and a service |
| 3 | A timer that finishes paid baskets, or a written promise from Medusa that it does | Small |
| 4 | Copies of the dashboard's database in another place | Small |
| 5 | A French speaker reads the French words | Half a day of a person |
| 6 | Skip the browser suites when only documents changed, because checks queue at busy times | Small. The check's name must stay |
| 7 | Error tracking, and visitor statistics without cookies | Small. Look at privacy first |
| 8 | A security test by an outsider | Money, and a decision |
| 9 | A licence, or "all rights reserved" | A decision |
| 10 | Firefox in the browser checks | Small |
| 11 | Quotes, companies with several buyers, spending limits | Large, in Medusa and ERPNext first |
| 12 | Orders through AI assistants | Large. A second way to buy, with its own security review |
