# Phones, speed and pictures

## Pictures

`picturesOf(product, variant, shop)` gives a product's pictures in order, and `<Picture>` shows one. Where the sizes come from, best first:

1. **The Commerce Bridge's picture store** (`PREFIX_pictures` in Medusa's metadata, with `media.fieldPrefix` as the prefix). The files are ready-made, so this app does no work. The store was still off on 24 December 2026.
2. **Our own resizer**, `/media/...`, for pictures on a site named in `media.hosts`. Each address is signed for one shop with `SESSION_SECRET`, so nobody else can use it. A new secret means new addresses. The answer may be cached for a year: let the CDN do so, because each server remembers only 64 MB. A copy keeps one thing of a photo's hidden data: how it was made, such as "made with AI" (IPTC DigitalSourceType), because Google wants that kept. When a photo has it only in a signed C2PA record, the two words for AI are read from there; the signature is not checked and not kept. Places and names are dropped.
3. **The picture as it is**, from any other site.

This shop's own choice (`media.salesChannelId`) and a colour's own pictures come before the product's. A picture that can't be resized is loaded from its own site.

## What may be kept, and where

| What | Phone, by the offline worker | CDN |
|---|---|---|
| Scripts, styles, fonts (`/_next/static/`) | Yes, kept first | A year |
| Resized pictures | Yes, the last 80 | A year |
| Home, category, collection, brand and product pages, and pages the staff wrote (returns, articles) | A copy fetched without cookies, at most 40, renewed when the page is opened again after 10 minutes. Shown only when there is no connection, marked as a copy with the time it was saved, with no order button | No: prices and stock must be fresh |
| Search results, basket, checkout, payment, order, account | Never | Never |

The worker lives at `<shop's path>/sw.js`, so a browser never gives it the rest of the website. Its caches begin with `sf:<shop id>:`, and it deletes no others. To take it off every phone, set `media.offline` to `false` in the shop's record.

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
