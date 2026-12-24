# Measuring the way from a visit to an order

How the shop counts visits, looks at products, baskets, checkout and orders, as totals of a day and without anybody's data. **Off for every shop.** The shop's half is built. The dashboard's half, which keeps and shows the numbers, is planned. **VERIFIED** against the code and its tests on 24 December 2026.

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
| `order` | Orders made | Once for each order, however often the return page is opened |

What brought a visit is one of nine words: `search`, `ai` (assistants such as ChatGPT), `social`, `chat` (WhatsApp and others), `email`, `ad`, `own` (the company's other website), `other`, `direct` (typed, saved, or not said). Links in a campaign say it themselves with `utm_source` and `utm_medium`.

For searches that found nothing, the words are kept too, because they say what customers miss.

## What never leaves the shop

- No cookie and nothing else is put on the visitor's device for this. So the shop **can't say how many different people came**, or whether one came back.
- No internet address, browser name, link, email, basket or order number is sent. The shop reads some of these from a request, turns them into one of the names above and forgets them. Which baskets took which step stays in the server's memory.
- Words of a search are dropped whole when they hold an email, a web address, more than five digits or more than six words. Parts with a digit are left out. **A name typed alone as a search can't be recognised,** so whoever may read these words must be staff, and the dashboard should delete them after some months (**RECOMMENDED**: 90 days).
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
3. The batch has a number of its own and stays the same until the dashboard has it. **The dashboard must ignore a batch number it has seen,** because an answer can get lost.

| The dashboard answers | The shop |
|---|---|
| Any 2xx | Forgets the batch |
| 400 | Drops the batch and logs `totals_refused`: it would never fit |
| Anything else, or nothing | Keeps it, goes on counting, tries again. Logs `totals_not_sent` once |

## Switching it on

1. The dashboard with `/totals` is online, and `SETTINGS_URL` and `SETTINGS_KEY` are set on the shop's server.
2. `"measure": true` in the shop's record. A record published from the dashboard takes the place of the file's, so the dashboard needs the same setting.
3. The shop's privacy page says that visits are counted without cookies. A lawyer's view on each country is **UNKNOWN**.

Drafts on the preview address are never counted.

## What we found out

- The offline worker fetches its own copy of each product page, which looks like a second visitor. It now says so in a header (`x-kept-copy`).
- Next.js hides from pages whether a request was made ahead of a click. In a browser test, pages fetched ahead didn't count.
- A browser test that answers for another website with Playwright's `route` switches the browser's memory off, and then a reload doesn't look like one. Use a small server instead (`tests/measure/measure.test.ts`).
