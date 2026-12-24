# Before the first line of store code

What we would settle first if we were building this storefront, in this order. Each point comes from something that cost us time.

1. **One real journey first.** One brand, one product, one address: open the page, choose a colour, pay with a test card, see the order in ERPNext, get the delivery message. Our first full circle came nine weeks after the first commit and found a fault that stopped every product.
2. **Who sells, whose goods, who receives the money: on one page, for each brand.** Our answer changed while the code was being written, and merged work was superseded. The seller decides the receipt, the tax, the payment account, the returns address and the delivery place.
3. **A second brand in the first week.** Your aim is many brands without code changes. That is only true once a second, very different brand runs from settings alone. Give it another language, another currency display and another product set. We made our own screens one by one and had to build a shared layer at the end.
4. **A leak test between brands, in CI.** Ask for brand A's product, basket, customer and picture at brand B's address, and expect nothing. Include caches: the key must hold the address or brand, the language and the currency.
5. **The road to production.** Automatic version tags, one image, staging, a rehearsal and a tried way back, before the second feature. Ours came late: one finished fix took a day to reach staging.
6. **Contracts with the other teams as files.** An example answer, a version and an owner for each thing you read. We and the Medusa team each built our own form of the same message, and one of us had to start again.
7. **A phone, a slow line and a real person in week one.** Count presses, typed boxes, words and page length by script. Our tests were green while one simple product took 39 presses to enter.
8. **What the shop does when a system behind it is silent.** For each of Medusa, sign-in, payment and delivery prices: what does the customer see, and can they still buy?
9. **A list of what only the owner can do,** with dates: domains, keys, payment accounts, sign-in registration. These waited longest in our project.

## What to keep from how you began

- A public-safety check in your first pull request. Ours came after the repositories were in use.
- One status file with exact words for each state, and a time on it.
- No store code before the plan is agreed.
- "No brand in the code" as a written rule. We suggest a check for it too: a word list of brand names and domains that may not appear outside settings and tests.

## Questions we would ask of the plan

- Is a brand found by address at the edge, in the application, or both? What does an unknown address show?
- What is shared between brands: customers, baskets, sign-in, search, pictures? Say it for each one.
- What happens to a brand's pages when an operator breaks its settings? Can they preview and go back?
- Which pages may be found by search engines, in which languages, and which address is the main one when a brand lives at a path and at a domain?
- Who approves a brand going live, and what must be true first?
