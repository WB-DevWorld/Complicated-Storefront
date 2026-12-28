# What sells in a shop

The page "What sells" in the dashboard shows each shop its own sales, stock and searches side by side: what sells best, what is sold out and wanted, what lies there, and where the stock says two things. **Built, tested on one computer with made-up shops, and off everywhere.** The people of a store and each seller in it have [a page of their own](#for-the-people-of-a-business).

It isn't the company's analysis over all systems, which is a project of its own. This one belongs to the shop and shows nothing of any other.

## What it shows

| List | What is in it |
|---|---|
| Sells best | Products by pieces, beside the same number of days before, and by category |
| Sold out, and wanted | On sale, at least one variant that nobody can buy, and it sold in these days or the days before, or customers asked to hear when it is back |
| Slow, with stock | At the pace of these days its stock lasts more than 180 days. Without products that were made in these days |
| Where the stock says two things | No variant at all; counted, but no number was ever entered where the shop sells from; counted and never in stock in at least 30 days of looking; some variants counted and others not |
| Searches that found nothing, what customers ask for | The first ten of [the day totals](MEASURING.md) and of [asked for](ASKED-FOR.md), with a link. Nothing is kept twice |

**It says what it doesn't know.** Stock that was never read is "not known" and never 0. Today isn't in the numbers.

## Where the numbers come from

- **Sales, from the lines of orders:** paid goods less what came back, without tax and delivery, as [`parts`](ORDER-PARTS.md) keeps them. Orders paid with test money are left out. This is used once `parts` has read every earlier order and the registry knows whose the shop's sales channel is. The page then shows amounts too, and tells sold-out variants apart.
- **Sales, until then:** the pieces of each product in the orders that the shop counted. They were not checked for payment or refunds, so the page shows no amount beside them. The answer names its source (`orders` or `counted`), and the page says it in words.
- **Stock:** the area `stock` in the back end asks Medusa every `STOCK_SECONDS`. It works out what a customer can have as Medusa does: the scarcest part decides, reserved pieces don't count, and only the places that the shop sells from. On 28 December 2026 this gave the same numbers as Medusa 2.24.3 itself gave a customer, for boxes cut from single pieces, uncounted goods and goods without a place.

## How stock is read

1. **Opening the page makes a shop's sales channel followed.** Only the dashboard knows which channels belong to shops, and this way nobody has to keep a second list right. A channel that nobody asked about for 90 days is left alone. So the first visit shows no stock, and the next one a minute or two later does.
2. **A look reads every product of the channel,** 50 at a time, because stock that changes moves no time in Medusa.
3. **It counts whole or not at all.** When Medusa stops halfway, or a product is deleted between two pages, what we had stays, with its older time, and the next try comes within five minutes.
4. **A day counts as out of stock** when nobody could buy that variant at any look of it. Only such days are kept, for 400 days.
5. **`Stock.left(channel, skus)`** answers for a few kinds only, for [a seller's own offers](OFFERS.md#in-medusa). It doesn't check whose the channel is: the caller does, and takes the channel from the registry. What isn't known or isn't counted is left out, which doesn't mean 0.

Medusa and ERPNext own the stock. Nobody sells by this copy, and nothing is sent back.

## Who sees what

| Right | Shows |
|---|---|
| `reports.see` | The page, and that something is sold out |
| `products.see` as well | How many pieces there are, how long they last, and links to the products |
| `money.see` as well | What goods brought, once order lines are there |
| `wants.manage` or `support.answer` as well | How many customers wait, and what they ask for. Never who |

A shop that shares its sales channel with another is refused, as on [the page of profit](BACK-END.md#how-the-profit-report-counts). The back end refuses a channel of another business, and every row of stock carries its business and store ([how that is kept](BACK-END.md#rules-and-what-enforces-them)).

## Switch it on and off

It needs [the back end](BACK-END.md) with `MEDUSA_URL`, `MEDUSA_ADMIN_KEY` and `STOCK_SECONDS`, such as `3600`, and `goods` in `BACKEND_PARTS` on the dashboard. The pages for the people of a business need `registry` there as well. The shop must count (Countries and payment), or nothing sold shows. With `PARTS_SECONDS` there as well, sales come from the lines of orders. **Go back:** take `goods` out, and empty `STOCK_SECONDS`.

**Look at first:** 10,000 products are 200 questions to Medusa for each look. That was not tried. When a look fails, the log says `stock_not_read` with the channel, and `product_not_understood` with the product's number.

## For the people of a business

Most people who sell are no staff of the dashboard. For them there is `/business/<id>/sells`, one of [the pages for the people of a business](BACK-END.md#who-may-do-what). With a store's id it shows the whole store, with a seller place's id only what that seller sells there. It has the same lists as the staff's page, without categories, searches and what customers ask for.

- **Rights:** `reports.see` at that store or place, and `money.see` for amounts. The back end decides both (`POST /insight/goods/here`). Somebody else's page looks like one that doesn't exist.
- **Whose goods they are:** sales come from the seller's own parts of orders. Of the stock, a seller sees the variants that [the engine](BACK-END.md#how-something-is-made-in-medusa) links to their business. In a store with one seller, everything is that one's.
- **"Not known yet"** stands there while orders were not read, or while Medusa has no sales channel for the store. What the shop counted doesn't say who sold it, so a seller in a marketplace never gets those numbers.

**Stock of sellers** shows once the engine has made [their offers](OFFERS.md) in Medusa. An offer that isn't there yet doesn't count as on sale here.

## Where it is

`backend/src/stock/`, `backend/src/insight/goods.ts` and `goods.service.ts`, `dashboard/src/goods.ts`, `dashboard/src/components/goods.tsx`, `dashboard/src/app/(business)/business/[id]/sells/`. Tests: `backend/tests/stock.test.ts`, `goods.test.ts` and `goods-here.test.ts`, `dashboard/tests/goods.test.ts` and `sells.test.ts`.
