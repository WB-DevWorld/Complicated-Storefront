# What sells in a shop

The page "What sells" in the dashboard shows each shop its own sales, stock and searches side by side: what sells best, what is sold out and wanted, what lies there, and where the stock says two things. **Built, tested on one computer with made-up shops, and off everywhere.** Later it is to show a seller the same for its own goods.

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

- **Sales, for now:** the pieces of each product in the orders that the shop counted. They were not checked for payment or refunds, so the page shows no amount beside them.
- **Sales, later:** order lines, less what came back. `insight` asks for them through one small interface, `SoldLines` in `backend/src/insight/goods.service.ts`. The area that keeps each seller's part of an order is to fill it. The answer names its source (`counted` or `orders`), and the page says it in words. With order lines the page shows amounts too, and tells sold-out variants apart.
- **Stock:** the area `stock` in the back end asks Medusa every `STOCK_SECONDS`. It works out what a customer can have as Medusa does: the scarcest part decides, reserved pieces don't count, and only the places that the shop sells from. On 28 December 2026 this gave the same numbers as Medusa 2.24.3 itself gave a customer, for boxes cut from single pieces, uncounted goods and goods without a place.

## How stock is read

1. **Opening the page makes a shop's sales channel followed.** Only the dashboard knows which channels belong to shops, and this way nobody has to keep a second list right. A channel that nobody asked about for 90 days is left alone. So the first visit shows no stock, and the next one a minute or two later does.
2. **A look reads every product of the channel,** 50 at a time, because stock that changes moves no time in Medusa.
3. **It counts whole or not at all.** When Medusa stops halfway, or a product is deleted between two pages, what we had stays, with its older time, and the next try comes within five minutes.
4. **A day counts as out of stock** when nobody could buy that variant at any look of it. Only such days are kept, for 400 days.

Medusa and ERPNext own the stock. Nobody sells by this copy, and nothing is sent back.

## Who sees what

| Right | Shows |
|---|---|
| `reports.see` | The page, and that something is sold out |
| `products.see` as well | How many pieces there are, how long they last, and links to the products |
| `money.see` as well | What goods brought, once order lines are there |
| `wants.manage` or `support.answer` as well | How many customers wait, and what they ask for. Never who |

A shop that shares its sales channel with another is refused, as on [the page of profit](BACK-END.md#how-the-profit-report-counts).

## Switch it on and off

It needs [the back end](BACK-END.md) with `MEDUSA_URL`, `MEDUSA_ADMIN_KEY` and `STOCK_SECONDS`, such as `3600`, and `goods` in `BACKEND_PARTS` on the dashboard. The shop must count (Countries and payment), or nothing sold shows. **Go back:** take `goods` out, and empty `STOCK_SECONDS`.

**Look at first:** 10,000 products are 200 questions to Medusa for each look. That was not tried. When a look fails, the log says `stock_not_read` with the channel, and `product_not_understood` with the product's number.

## For one seller

The calculation (`backend/src/insight/goods.ts`) takes products and order lines and doesn't ask whose they are, and `SoldLines` already takes a seller's place. What is missing is which products belong to a place, and an address that takes one. Both wait for the register of businesses, stores and sellers.

## Where it is

`backend/src/stock/`, `backend/src/insight/goods.ts` and `goods.service.ts`, `dashboard/src/goods.ts`, `dashboard/src/components/goods.tsx`. Tests: `backend/tests/stock.test.ts`, `backend/tests/goods.test.ts`, `dashboard/tests/goods.test.ts`.
