# Roadmap

What comes next, in order. What is happening today is in [the status](../status/LAUNCH-STATUS.md), and faults are in [known issues](KNOWN-ISSUES.md). **VERIFIED** on 24 December 2026, 10:55 Ghana time. Section 3: 21:36 the same day, against the open pull requests.

A line leaves this page when it is merged and written down where it belongs.

## 1. Prove it on staging

Staging is online since 24 December, about 10:16, with real products. Now:

- A measured load ([how](PASS-MARKS.md)), real phones, a screen reader.
- A test-mode payment through the real Paystack.
- A real sign-in for staff, and for a customer on production. A customer's passed on AccessLobby staging on 24 December 2026, also in the hosted staging shop and with an order there.
- An order that reaches ERPNext with the right company, tax and total.

## 2. Open Ghana

**In January 2028, together with the platform.** The owner decided this on 27 December 2026; no day is named. It replaces 28 December 2026.

The order of steps across all teams is in [the opening day](OPENING-DAY.md). Everything in [pass marks](PASS-MARKS.md) and [opening the shop](OPENING-THE-CETECH-SHOP.md), and:

- Messages about an order (placed, paid, sent, cancelled). No system sends any for this shop today.
- The words of the delivery, returns, privacy and contact pages, and the facts in them: the seller's legal name, the address, the phone and email. Drafts are with the owner. The returns page is in, with 14 days (the owner's choice, 24 December 2026). Left as it is for now (the owner, 26 December), to be looked at again: what happens when the shop sends faulty or wrong goods. Still open: a lawyer's look. The product page, the basket and the payment page link to them once they exist ([how](../architecture/PUBLISHED-SETTINGS.md)).
- Names for the people who help customers and who are called when it breaks. [The jobs](../operations/SUPPORT-AND-NIGHT-DUTY.md), [the steps](../runbooks/TROUBLE.md) and [the practice day](../runbooks/PRACTICE-DAY.md) are written; the owner names the people.

## 3. Being built now

The [open pull requests](https://github.com/WB-DevWorld/Complicated-Storefront/pulls) are the list. What each one is for is in [the status](../status/LAUNCH-STATUS.md), under "In progress".

## 4. After the opening

**Look at each line again.** This list was written when the opening was days away. Since 27 December 2026 it is January 2028, so "after the opening", here and in our other documents, would mean a year of waiting. A line that waited only so as not to disturb the opening can be done now. A line that waits for real customers, the owner or another team still waits. Nobody has sorted them yet.

| What | Needs |
|---|---|
| Sales outside Ghana | The shop's part is built and switched off ([how](../architecture/SELLING-ABROAD.md)). The owner's answers to five questions there, the company that sells in dollars, dollar prices, delivery prices, weights, and a yes that goods may travel (B items in [the requests](REQUESTS-TO-TEAMS.md)) |
| Trade prices, and the form to ask for them | Built and switched off. Prices for each group from ERPNext, and the Bridge's side of the form (T items) |
| Asking for a price for a large quantity | Built and switched off ([how](../architecture/BUYING-AS-A-BUSINESS.md#asking-for-a-price)). Order emails, somebody who answers, and the privacy page |
| Customer reviews | Built and switched off. The dashboard online, then the owner's yes ([how](../architecture/PUBLISHED-SETTINGS.md#reviews-by-customers)) |
| Customer support | Built and switched off ([how](../architecture/CUSTOMER-SUPPORT.md)): a help page, one list of questions and returns for each shop, answers by email and a private page. The dashboard online, a mailbox that sends, somebody who answers every working day, a privacy page, and the owner's word on how long messages are kept |
| Asking for what a shop doesn't have, and hearing when it is back | Built and switched off ([how](../architecture/ASKED-FOR.md)). The same as customer support, and somebody who looks at "Asked for" every working day. A Material Request that makes itself is built on both sides and off; it needs Bridge 0.31.0 and a login: E8 in [the requests](REQUESTS-TO-TEAMS.md) |
| The newsletter | Built and hidden. The list software online, and a privacy page ([how](../architecture/NEWSLETTER.md)) |
| Job lists, such as painting a room | Built and off ([how](../architecture/JOB-LISTS.md)). Paint, primer and tools sorted into categories, coverage and contents from the PIM, then a form in the dashboard |
| Visitor statistics | Working on staging since 24 December, off for live shops ([how](../architecture/VISITORS.md)). A live shop needs its privacy page |
| Menus for each shop | Built. The dashboard online |
| Articles | Built. The dashboard online, and articles the owner approved |
| Counting the way from a visit to an order | Built and switched off ([how](../architecture/MEASURING.md)). The dashboard online, and a privacy page. Money and profit: M12 and E7 |
| Campaign links, followed to the order | Built and switched off ([how](../architecture/CAMPAIGNS.md)). A paragraph on the privacy page and a line in the server's file switch it on. A report of what each campaign cost and earned comes with the back end |
| Referral links, followed to the order | Built and switched off ([how](../architecture/REFERRALS.md)). Partners and their codes are in the dashboard. A privacy page switches it on. Commission and points: ERPNext and the Bridge (R items), then the owner's rates |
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
| 1 | [Lock `main` to pull requests with green checks; turn on GitHub's security scans](../engineering/DEVELOPMENT.md#the-lock-on-main). The rule is a file, ready to import | Minutes, by the owner |
| 2 | Alerts that reach a phone | An hour, and a service |
| 3 | A timer that finishes paid baskets, or a written promise from Medusa that it does | Small |
| 4 | Copies of the dashboard's database in another place | Small |
| 5 | A French speaker reads the French words | Half a day of a person |
| 6 | Skip the browser suites when only documents changed, because checks queue at busy times | Small. The check's name must stay |
| 7 | Error tracking | Small. Look at privacy first |
| 8 | A security test by an outsider | Money, and a decision |
| 9 | A licence, or "all rights reserved" | A decision |
| 10 | Quotes, companies with several buyers, spending limits | Large, in Medusa and ERPNext first |
| 11 | Orders through AI assistants | Large. A second way to buy, with its own security review |
