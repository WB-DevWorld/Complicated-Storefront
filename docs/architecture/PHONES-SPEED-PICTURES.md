# Phones, speed and pictures

## Pictures

`picturesOf(product, variant, shop)` gives a product's pictures in order, and `<Picture>` shows one. Where the sizes come from, best first:

1. **The Commerce Bridge's picture store** (`PREFIX_pictures` in Medusa's metadata, with `media.fieldPrefix` as the prefix). The files are ready-made, so this app does no work. The store was still off on 24 December 2026.
2. **Our own resizer**, `/media/...`, for pictures on a site named in `media.hosts`. Each address is signed for one shop with `SESSION_SECRET`, so nobody else can use it. A new secret means new addresses. The CDN and browsers may keep the answer for a day: let the CDN do so, because each server remembers only 64 MB. After that they ask again, and an unchanged picture costs one short question to its own site. A copy keeps one thing of a photo's hidden data: how it was made, such as "made with AI" (IPTC DigitalSourceType), because Google wants that kept. When a photo has it only in a signed C2PA record, the two words for AI are read from there; the signature is not checked and not kept. Places and names are dropped.
3. **The picture as it is**, from any other site.

This shop's own choice (`media.salesChannelId`) and a colour's own pictures come before the product's. A picture that can't be resized is loaded from its own site.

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

An iPhone never offers to install, so from the second page a visit shows how to do it by hand. "Not now" hides either message for 30 days, and neither appears while somebody orders.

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

It runs against a pretend Medusa on the same machine, so it finds our own mistakes, not a slow server. Real visits report LCP, INP, CLS, FCP and TTFB to `/vitals`, which writes one log line with the shop and the kind of page, and nothing about the person. Those numbers decide whether the shop is fast. INP can only be judged there.

`pnpm test:iphone` opens the same app in WebKit, the engine of every iPhone browser: pages, pictures, basket and checkout, with no script errors. It can't stand in for a real iPhone for installing or offline use.

`pnpm load <shop address>` sends 50 people to read a shop for a minute. Ask whoever runs the shop first.

## With many products

The shop keeps a short record of every product of a shop and region in memory, and searches, sorts and counts in it (`src/lib/catalogue.ts`, `src/lib/find.ts`). `pnpm test:scale` measures that with made-up products. It is run by hand, never by the checks, because the times are one computer's.

**VERIFIED** on 25 December 2026, on Node 22.24 with 4 cores of an Intel Xeon at 2.30 GHz and 16 GB, while other work ran on the same machine, so take a tenth more or less for nothing. Each product had two versions and eight details on average. The network, Medusa's own work and drawing the page are **not** in these times.

| Milliseconds: the middle of 15 (the longest) | 3,800 products | 10,000 | 50,000 |
|---|---|---|---|
| Read the list again, without waiting for Medusa: ms | 171 | 373 | 1878 |
| … of that, longest time nobody else is answered: ms | 39 | 35 | 39 |
| Questions to Medusa for one reading | 19 | 50 | 250 |
| Memory the list holds: MB | 10 | 26 | 132 |
| Search: one common word | 6.3 (10.7) | 15.4 (17.3) | 80.8 (94.8) |
| Search: three words | 16.7 (19.6) | 36.7 (41.2) | 183.7 (200.7) |
| Search: a product's own code | 4.9 (5.8) | 20.1 (22.5) | 110.1 (124.3) |
| Search: a word spelled wrongly | 4.4 (6.2) | 19.0 (20.6) | 87.6 (116.0) |
| Search: words nobody sells | 8.0 (10.3) | 25.4 (27.8) | 118.8 (132.1) |
| Search: a long question of ten words | 45.3 (52.2) | 111.0 (122.8) | 487.4 (518.7) |
| Page of search results (one common word) | 8.7 (10.4) | 21.8 (24.0) | 107.5 (117.0) |
| All products, by name | 14.1 (18.9) | 32.6 (36.8) | 239.0 (275.4) |
| All products, by price | 12.0 (12.9) | 31.6 (39.9) | 213.2 (243.5) |
| All products, newest in stock, as on a home page | 12.2 (17.3) | 32.7 (37.0) | 244.0 (286.9) |
| All products, one brand and one detail chosen | 9.6 (19.4) | 22.2 (24.8) | 156.8 (176.7) |
| One category, by name | 0.7 (1.0) | 2.1 (3.8) | 22.7 (31.0) |
| Facts about one category | 0.3 (0.4) | 0.7 (2.7) | 5.2 (10.6) |
| A picture for each of 20 categories | 2.6 (3.6) | 6.8 (8.4) | 97.8 (108.5) |
| Numbers of 20 categories | 4.6 (5.8) | 9.3 (9.9) | 50.1 (99.4) |
| Brands, once for each reading | 9.2 (13.8) | 23.8 (26.4) | 106.5 (134.2) |

What it means:

- **Since 28 December each version's choices, price and stock are in the record too,** and details are only counted where a list offers them as filters. Measured again with 10,000 products on another computer, before and after: the record 27 and 32 MB, all products by name 31 and 10 ms, one brand and one detail among all products 24 and 36 ms, one category with a size and a shade chosen 3 ms. The table above is older.
- **Up to 10,000 products it is quick enough.** A list or a search takes 10 to 40 ms, a long question about 110.
- **At 50,000 it works, but one server process does one thing at a time.** A list of everything takes about a quarter of a second, and all other visitors of that copy wait meanwhile. So one copy can draw about four such lists a second. A single category stays quick, at any size.
- **Every reading asks Medusa 250 times at 50,000,** for each shop, region and copy, at most every five minutes. What that costs Medusa is **UNKNOWN**: measure it on staging first.
- **Memory:** about 2.6 MB for each 1,000 products, for each shop and region, and twice that while a list is renewed.

Three repairs came out of this measurement. At 50,000 products: a search for one word went from 180 to 81 ms, because the words of a list are now collected once. The pictures for 20 categories went from 390 to 98 ms. And reading the list again kept everybody else waiting for 1.6 seconds at a stretch, now 39 ms.

**RECOMMENDED** before a shop passes about 20,000 products: count the filters only for pages that show them (half of the time of a whole list), keep the usual orders ready beside the list, and test with the real Medusa. Far beyond 50,000, or with many large shops in one process, use a search engine of its own, such as Meilisearch or Postgres' own search.
