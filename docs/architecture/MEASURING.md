# Measuring the way from a visit to an order

How the shop counts visits, looks at products, baskets, checkout and orders, as totals of a day and without anybody's data. The operator dashboard keeps the numbers and shows them under "From visits to orders". **Built, and off for every shop.** **VERIFIED** against the code and its tests on 24 December 2026.

## What is counted

For each shop, day (UTC, the time in Ghana) and country:

| Name | Counts | When |
|---|---|---|
| `visit` | Visits | A person opens a page of the shop from somewhere else. With it, what brought them |
| `product` | Looks at products | A product's page is shown. Choosing a size there is the same look |
| `search`, `empty` | Searches that opened the list, and those that found nothing | Filters, order and pages are the same search. Suggestions while typing are not counted |
| `basket` | Baskets begun | The first product goes in |
| `address`, `delivery`, `pay` | Baskets that reached checkout page 1, 2 and 3 | Once for each basket |
| `sent` | Baskets sent to the payment page | Once for each basket, also when the customer comes back and tries again |
| `order` | Orders made | Once for each order, however often the return page is opened. Never one that waits for [Mobile Money sent by hand](MOBILE-MONEY-BY-HAND.md): nobody tells the shop when it is paid |

A shop that shows [how many were sold](TRUST-AND-SERVICE.md#how-sold-is-counted) also adds up the pieces of each product in its orders.

What brought a visit is one of nine words: `search`, `ai` (assistants such as ChatGPT), `social`, `chat` (WhatsApp and others), `email`, `ad`, `own` (the company's other website), `other`, `direct` (typed, saved, or not said). Links in a campaign say it themselves with `utm_source` and `utm_medium`.

Three more count a shop's own texts, by their address, such as `articles/paint-sizes`:

| Name | Counts |
|---|---|
| `reads` | How often a page or an article was opened |
| `landed` | Visits that began there, with what brought them. This says which texts search engines and AI assistants send people to |
| `led` | Steps from there to a product |

A text keeps its numbers under the name it had then. What a search engine showed without a visit isn't known here: that is in the shop's own Search Console.

For searches that found nothing, the words are kept too, because they say what customers miss. What the page then shows is in [the shop's own search](SHOP-SEARCH.md#when-nothing-is-found).

## What never leaves the shop

- No cookie and nothing else is put on the visitor's device for this. So the shop **can't say how many different people came**, or whether one came back.
- No internet address, browser name, link, email, basket or order number is sent. The shop reads some of these from a request, turns them into one of the names above and forgets them. Which baskets took which step stays in the server's memory.
- Words of a search are dropped whole when they hold an email, a web address, more than five digits or more than six words. Parts with a digit are left out. **A name typed alone as a search can't be recognised,** so the dashboard shows words to staff only once they were searched three times, and deletes all words after 90 days.
- `totalsSchema` in `src/settings/measure.ts` has no field for anything else, and the shop checks each batch against it before sending. `tests/unit/measure.test.ts` tries to get personal data through.

## How far to trust the numbers

- **They are for seeing where people stop, not for the books.** Paid, refunded and delivered come from Medusa and ERPNext.
- An order counts when the shop sees it. If the customer pays and never comes back, Medusa makes the order and it is missing here.
- Programs that say what they are don't count. One that pretends to be a browser does, and so does staff.
- A page that a phone shows from its own memory, without asking the shop, doesn't count.
- Up to 15 seconds are lost when a copy of the shop stops. After a restart, a basket that was under way can count a step a second time. An order can't, in the same browser.

## How it travels

1. `src/measure/visitor.ts` decides whether a request is a person's and what brought them. `src/measure/tally.ts` counts in memory. The proxy counts visits; pages and forms count the rest.
2. Every 15 seconds the shop sends what is new to `POST SETTINGS_URL/totals`, with the key.
3. The batch has a number of its own and stays the same until the dashboard has it. The dashboard adds a batch number only once, because an answer can get lost.
4. The dashboard (`dashboard/src/totals.ts`) adds the numbers to one row for each shop, day, country and name. Staff see the shops they work in, and nobody can change a number there. With `BACKEND_URL` set it passes the batch on to [the back end](BACK-END.md#how-the-day-totals-move), which then keeps the numbers instead. No server does that yet.

| The dashboard answers | The shop |
|---|---|
| Any 2xx | Forgets the batch |
| 400 | Drops the batch and logs `totals_refused`: it would never fit |
| Anything else, or nothing | Keeps it, goes on counting, tries again. Logs `totals_not_sent` once |

## Switching it on

1. A dashboard with this part is online, and `SETTINGS_URL` and `SETTINGS_KEY` are set on the shop's server.
2. The platform owner ticks "Count visits, baskets and orders" for the shop, under Countries and payment, and publishes. A shop that only has a file uses `"measure": true` there.
3. The shop's privacy page says that visits are counted without cookies. A lawyer's view on each country is **UNKNOWN**.

Drafts on the preview address are never counted.

## How long it is kept

| What | How long |
|---|---|
| Totals of a day | No end is set, to compare one year with another. They hold nothing about a person. Chosen by the builders; the owner may set one |
| Words of searches that found nothing | 90 days |
| Batch numbers | 30 days |

## What is not here yet

Money paid, refunds, costs, profit and low stock belong to Medusa and ERPNext. What we asked them for: M12 and E7 in [the requests](../plan/REQUESTS-TO-TEAMS.md); E7, the day's report, is built at the Bridge since 24 December 2026. When they come, keep test payments and refunds apart, and never add up two currencies. Show money to the platform owner only at first: the dashboard has no right of its own for seeing sales, and everybody who was given a shop sees this page. Say on the page that delivery paid to the rider is not in the amounts, and that ERPNext is the source for the books.

## What we found out

- The offline worker fetches its own copy of each product page, which looks like a second visitor. It now says so in a header (`x-kept-copy`).
- Next.js hides from pages whether a request was made ahead of a click. In a browser test, pages fetched ahead didn't count.
- A browser test that answers for another website with Playwright's `route` switches the browser's memory off, and then a reload doesn't look like one. Use a small server instead (`tests/measure/measure.test.ts`).
