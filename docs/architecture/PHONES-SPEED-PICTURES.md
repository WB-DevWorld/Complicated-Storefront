# Phones, speed and pictures

## Pictures

`picturesOf(product, variant, shop)` gives a product's pictures in order, and `<Picture>` shows one. Where the sizes come from, best first:

1. **The Commerce Bridge's picture store** (`PREFIX_pictures` in Medusa's metadata, with `media.fieldPrefix` as the prefix). The files are ready-made, so this app does no work. The store was still off on 24 December 2026.
2. **Our own resizer**, `/media/...`, for pictures on a site named in `media.hosts`. Each address is signed for one shop with `SESSION_SECRET`, so nobody else can use it. A new secret means new addresses. The CDN and browsers may keep the answer for a day: let the CDN do so, because each server remembers only 64 MB. After that they ask again, and an unchanged picture costs one short question to its own site. A copy keeps one thing of a photo's hidden data: how it was made, such as "made with AI" (IPTC DigitalSourceType), because Google wants that kept. When a photo has it only in a signed C2PA record, the two words for AI are read from there; the signature is not checked and not kept. Places and names are dropped.
3. **The picture as it is**, from any other site.

This shop's own choice (`media.salesChannelId`) and a colour's own pictures come before the product's. A picture that can't be resized is loaded from its own site.

**How large a copy a phone fetches.** We make copies 240, 400, 640, 800, 960 and 1,600 dots wide, and the browser picks one from `sizes`. On product pages `sizes` is the picture's real width, without the page's margins (`mainSizes` in `src/media/sizes.ts`), and the sharpest phones are told three quarters of it, because nobody sees more than two dots for each point. A design that changes its product page changes these words too: one that says "the whole screen" makes many phones fetch the 1,600 copy. `pnpm test:speed` checks it on two phones and a tablet.

**Products without a photo** show a drawn parcel. It is a background picture and not a mask: Chrome counted the masked one as the page's main content only after all scripts, 1.3 seconds later than people saw it.

Measured on 1 January 2027 on a test computer, on the slowed phone below, middle of three visits, all seven designs: with a photo 1.4 to 1.5 seconds before and 0.9 to 1.1 after; without one up to 2.3 before and 0.8 after. Chosen by Claude, not confirmed by the owner: the three quarters, and the 800 size.

### When a picture is taken down

`<Picture>` shows the empty picture box in place of any picture that fails, so no list, product page, basket, checkout or order shows the browser's broken-picture sign. A picture inside a product's own text that fails leaves nothing behind. Not covered: a visit without scripts, and logos and pictures in articles, which staff keep in the dashboard themselves.

Our copies follow the picture's own site. Once it answers 404 or 410 for the original:

| Copy | Gone |
|---|---|
| This server's memory | Within a day |
| The CDN and browsers | Within two days: they ask again after one, and may show their copy once more meanwhile |
| The offline worker on a phone | Shown at most once more when it is a day old, then deleted. A phone that never opens the shop again keeps its copy |

A picture staff put in the dashboard goes when no shop shows it any more: the shop's file a day later, and other copies as above.

Two things keep a copy longer. **While the original's site is away** or answers anything else (403, 500, a redirect), copies stay, so that a failure over there doesn't empty our shelves: in this server's memory for a week, elsewhere until that site answers. And **while the original is still online** we can't know that it was taken down: unpublishing it in the PIM alone is not enough. That needs a message from the PIM ([row 25](PRODUCT-KINDS.md)). A day in the browser was our own proposal. What it costs people on slow phones is not measured. What to do at once: [the runbook](../runbooks/HOSTING.md#when-a-picture-must-go).

## What may be kept, and where

| What | Phone, by the offline worker | CDN |
|---|---|---|
| Scripts, styles, fonts (`/_next/static/`) | Yes, kept first | A year |
| Resized pictures | Yes, the last 80, asked for again after a day | A day, and one more while it asks again |
| Home, category, collection, brand and product pages, and pages the staff wrote (returns, articles) | A copy fetched without cookies, at most 40, renewed when the page is opened again after 10 minutes. Shown only when there is no connection, marked as a copy with the time it was saved, with no order button | No: prices and stock must be fresh |
| Search results, basket, checkout, payment, order, account | Never | Never |

The worker lives at `<shop's path>/sw.js`, so a browser never gives it the rest of the website. Its caches begin with `sf:<shop id>:`, and it deletes no others. To take it off every phone, set `media.offline` to `false` in the shop's record.

A search sent while the browser says it is offline waits on the page and says so. It opens as soon as the shop answers, unless the person has gone elsewhere or typed something else (`src/pwa/waiting-search.ts`). The shop is asked at once and every 5 seconds, because a browser may say it is offline when it isn't. No other form is ever sent later by itself.

An iPhone never offers to install, so from the second page a visit shows how to do it by hand. "Not now" hides either message for 30 days, and neither appears while somebody orders or fills in a form. At the end of a page the message has room of its own, so it hides nothing.

The installed app's identity is the shop's path, with `brand.appName` and `brand.icons` from the record. Without icons, they are drawn from the name and main colour. **Don't change a shop's path after people have installed it:** it would become a second app.

## Pass marks, checked on every pull request

`pnpm test:speed` opens the built app in Chrome, slowed to a mid-range phone (processor 4 times slower, 1.6 Mbit/s, 150 ms). For each mark, the middle value of three visits must pass, or of seven when three do not:

| Mark | Limit |
|---|---|
| Main content visible (LCP) | 2.5 s |
| Layout shift (CLS) | 0.1 |
| Blocking time, in place of INP | 200 ms |
| Scripts, as downloaded | 200 KB |
| Pictures, as downloaded | 500 KB |

The same test buys something, with a pretend Medusa that works as long on each question about a basket as the real one, one after another. From pressing "Add to basket" to seeing the goods, and from sending the address or the delivery to the next page's main content, the middle visit may take 1 second and the slowest 2. Basket and checkout page keep to 2.5 seconds.

**How buying stays quick:** every question about a basket costs Medusa work, so each step asks as few as it can (`tests/web/shop.test.ts` counts them). A first product makes the basket with the goods in it, in one question. A change uses Medusa's answer to it and doesn't ask again. "Add to basket" answers with the whole basket, which the side panel shows at once. The delivery choices and taxes are asked for beside the basket, not after it. None of these answers is kept. [Several buyers at once](../quality/LOAD-TESTS.md#buying-with-the-real-medusa) are measured by hand.

It runs against a pretend Medusa on the same machine, so it finds our own mistakes, not a slow server. Real visits report LCP, INP, CLS, FCP and TTFB to `/vitals`, which writes one log line with the shop and the kind of page, and nothing about the person. Those numbers decide whether the shop is fast. INP can only be judged there.

`pnpm test:iphone` opens the same app in WebKit, the engine of every iPhone browser: pages, pictures, basket and checkout, with no script errors. It can't stand in for a real iPhone for installing or offline use.

`pnpm load <shop address>` sends 50 people to read a shop for a minute. Ask whoever runs the shop first.

## With many products

The shop keeps a short record of every product of a shop and region in memory, and searches, sorts and counts in it (`src/lib/catalogue.ts`, `src/lib/find.ts`). `pnpm test:scale` measures that with made-up products. It is run by hand, never by the checks, because the times are one computer's.

**VERIFIED** on 28 December 2026, on Node 22.24 with 4 cores of an Intel Xeon at 2.10 GHz and 16 GB. Each product had two versions and eight details on average. The network, Medusa's own work and drawing the page are **not** in these times.

| Milliseconds: the middle of 15, and the first time after a reading | 10,000 products | 50,000 | 100,000 |
|---|---|---|---|
| Read the list again, without waiting for Medusa | 391 | 1,769 | 3,763 |
| … of that, longest time nobody else is answered | 33 | 40 | 64 |
| Questions to Medusa for one reading | 50 | 250 | 500 |
| Memory the list holds: MB | 27 | 136 | 272 |
| Collecting the words, at the first search after a reading | 70 | 257 | 540 |
| Search: one common word | 6 | 19 | 37 |
| Search: three words | 13 | 43 | 77 |
| Search: a product's own code | 2 | 17 | 38 |
| Search: a word spelled wrongly | 4 | 18 | 35 |
| Search: words nobody sells | 7 | 21 | 39 |
| Search: a long question of ten words | 27 | 57 | 96 |
| Page of search results (one common word) | 7 | 31 | 57 |
| All products, by name | under 0.1, first 27 | under 0.1, first 134 | under 0.1, first 294 |
| All products, by price | under 0.1, first 9 | under 0.1, first 51 | under 0.1, first 132 |
| All products, newest in stock, as on a home page | under 0.1, first 31 | under 0.1, first 137 | under 0.1, first 330 |
| All products, one brand and one detail chosen | under 0.1, first 21 | under 0.1, first 61 | under 0.1, first 120 |
| One category, by name | under 0.1, first 4 | under 0.1, first 10 | under 0.1, first 19 |
| A picture for each of 20 categories | 3 | 29 | 66 |
| Numbers of 20 categories | 2 | 6 | 16 |
| Brands, once for each reading | 18 | 97 | 197 |

What it means:

- **Since the filter by size and colour, later on 28 December, a list holds each version's choices, price and stock too.** Measured again: 34 MB at 10,000 products and 172 at 50,000, the longest time nobody else is answered 54 and 105 ms, one category with a size and a shade chosen 5 and 18 ms the first time. The table above is from before that.
- **Up to about 50,000 products it is quick enough.** Until 28 December every page view sorted and counted all products of the shop again: 0.2 seconds at 50,000, while all other visitors of that copy waited. Now each order of the list is made once for each reading, and each list and its filters are counted once.
- **What is kept stays small:** at most two things for each product, and what was asked for longest ago goes first. So a choice of filters that nobody made before is still counted, in 61 ms at 50,000.
- **Every reading asks Medusa 250 times at 50,000,** for each shop, region and copy, at most every five minutes. What that costs Medusa is **UNKNOWN**: measure it on staging first.
- **Memory:** about 3.4 MB for each 1,000 products, for each shop and region, about 0.6 more once somebody searches, and twice that while a list is renewed. This is the next limit: give a copy more memory before one shop passes about 50,000 products.
- `tests/unit/large-lists.test.ts` compares the kept lists with sorting and counting everything anew.

**RECOMMENDED:** test with the real Medusa before a shop passes about 20,000 products. Far beyond 50,000, or with many large shops in one process, lists and search must leave the shop's memory, for Postgres in the back end as in [the search over all stores](SEARCH-ALL-STORES.md). That isn't built, and nobody needs it yet.
