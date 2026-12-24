# Roadmap

What comes next, in order. What is happening today is in [the status](../status/LAUNCH-STATUS.md), and faults are in [known issues](KNOWN-ISSUES.md). **VERIFIED** on 24 December 2026, 10:55 Ghana time. Section 3: 18:15 the same day, against the open pull requests.

A line leaves this page when it is merged and written down where it belongs.

## 1. Prove it on staging

Staging is online since 24 December, about 10:16, with real products. Now:

- A measured load ([how](PASS-MARKS.md)), real phones, a screen reader.
- A test-mode payment through the real Paystack.
- A real sign-in for staff, and for a customer on production. A customer's passed on AccessLobby staging on 24 December 2026, also in the hosted staging shop. A signed-in order there is not tested yet.
- An order that reaches ERPNext with the right company, tax and total.

## 2. Open Ghana

Everything in [pass marks](PASS-MARKS.md) and [opening the shop](OPENING-THE-CETECH-SHOP.md), and:

- Messages about an order (placed, paid, sent, cancelled). No system sends any for this shop today.
- The words of the delivery, returns, privacy and contact pages, and the facts in them: the seller's legal name, the address, the phone and email. Drafts are with the owner. The returns page is in, with 14 days (the owner's choice, 24 December 2026). Still open there: what happens when the shop sends faulty or wrong goods, and a lawyer's look. The product page, the basket and the payment page link to them once they exist ([how](../architecture/PUBLISHED-SETTINGS.md)).
- Somebody who is called when it breaks.

## 3. Being built now

| Work | Pull request |
|---|---|
| What delivery costs, in the basket | [123](https://github.com/WB-DevWorld/Complicated-Storefront/pull/123) |
| The owner sets in the dashboard how customers pay for delivery | [126](https://github.com/WB-DevWorld/Complicated-Storefront/pull/126) |
| Settings of its own for each theme | [128](https://github.com/WB-DevWorld/Complicated-Storefront/pull/128) |
| What every kind of product needs on its page | [125](https://github.com/WB-DevWorld/Complicated-Storefront/pull/125) |
| Links to the delivery, returns, privacy and contact pages | [107](https://github.com/WB-DevWorld/Complicated-Storefront/pull/107) |
| Counting the way from a visit to an order | [112](https://github.com/WB-DevWorld/Complicated-Storefront/pull/112) |

## 4. After the opening

| What | Needs |
|---|---|
| Sales outside Ghana | Dollar prices, delivery prices, weights, and a yes that goods may travel (B items in [the requests](REQUESTS-TO-TEAMS.md)) |
| Trade prices, and the form to ask for them | Built and switched off. Prices for each group from ERPNext, and the Bridge's side of the form (T items) |
| Customer reviews | Built and switched off. The dashboard online, then the owner's yes ([how](../architecture/PUBLISHED-SETTINGS.md#reviews-by-customers)) |
| The newsletter | Built and hidden. The list software online, and a privacy page ([how](../architecture/NEWSLETTER.md)) |
| Visitor statistics | Built and switched off ([how](../architecture/VISITORS.md)). Umami on the monitoring server, and a privacy page |
| Articles | Built. The dashboard online, and articles the owner approved |
| Counting the way from a visit to an order | Built and switched off ([how](../architecture/MEASURING.md)). The dashboard online, and a privacy page. Money and profit: M12 and E7 |
| Sold, viewing now, customers, same-day delivery and the store on the product page | Built and off ([how](../architecture/TRUST-AND-SERVICE.md)). The dashboard online, then staff fill them in |
| The dashboard online | Staging first, then a tested staff sign-in |
| Moving visitors from the earlier shop | [The five rules](../architecture/SEARCH-AND-AI.md#moving-from-an-old-shop) |
| A second real brand by settings only | A brand. It is the proof of the whole idea |
| Packs | M8 and B8 |
| Goods beyond simple new ones: used, by length, digital, with an age limit, parts for vehicles | [The list, in order](../architecture/PRODUCT-KINDS.md#what-our-shop-lacks), most of them after a new field from the PIM |
| Independent themes, each with its own pages and settings | [Decided](../decisions/independent-themes.md). Begun with the product page; five phases ([order of work](../architecture/THEMES.md#order-of-work)) |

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
| 7 | Error tracking | Small. Look at privacy first |
| 8 | A security test by an outsider | Money, and a decision |
| 9 | A licence, or "all rights reserved" | A decision |
| 10 | Firefox in the browser checks | Small |
| 11 | Quotes, companies with several buyers, spending limits | Large, in Medusa and ERPNext first |
| 12 | Orders through AI assistants | Large. A second way to buy, with its own security review |
