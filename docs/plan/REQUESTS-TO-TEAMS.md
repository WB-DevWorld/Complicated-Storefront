# What the CETECH shop needs from each team, for 28 December 2026

**Written 24 December 2026, Ghana time (UTC).** The owner decided on 24 December that the CETECH shop at `cetechbpa.com/intl` opens with full retail: quantity (bulk) prices, online checkout and orders, and that customers outside Ghana see dollar prices. **The opening moved from 26 to Monday 28 December** (the owner, 24 December, 17:22, by [Medusa's note](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116#issuecomment-8040934882)). What is answered and what is still open stands in the [status page](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md#what-we-need-from-each-team-for-monday); this page keeps each need with its reason.

How to read it: **A** is needed before the shop can open in Ghana. **B** is needed before customers outside Ghana can pay. **C** improves the shop and does not hold it up.

**Order of work.** Matlao's release and the production queue keep their place. Please do staging first. The days and the order of steps across all teams are in [the opening day](OPENING-DAY.md).

Every shop change below must leave the Matlao shop as it is.

**Data for the product page** is in one shared table, [issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121), with an owner for each gap. Medusa, ERPNext, the PIM and the Bridge have answered (24 December 2026).

## 1. ERPNext

| # | Need | Why | Done when |
|---|---|---|---|
| E1 **A** | The first CETECH products with a retail price and stock in the selling company's warehouse. The proposed first 100 went to the owner as a private file | An item without a price or stock isn't sent or can't be bought | They show on the staging shop with price and stock |
| E2 **A** | Quantity prices for those products, for everyone who shops (retail bulk): item, from quantity, price, currency | Production had none that we could see. The shop shows the table and Medusa charges it | One product has at least two steps in ERPNext |
| E3 **A** | Which company sells on this shop. The owner says it is **not always** Consolidated Businesses: CETECH Ghana also sells its own goods directly here. Please amend ADR-0011 with the owner | Today every document says Consolidated Businesses sells every online order. The company decides the warehouse, the tax, the receipt and the bank account | The amended decision is written, with each company's warehouse, cost centre, tax template, delivery account and Paystack bank account |
| E4 **B** | A company kept in US dollars for customers outside Ghana, with a dollar retail price list, a dollar quantity price list, its warehouse, and its tax rule for exports | The owner's decision of 24 December | One product has a dollar price, and one test order in dollars becomes a draft Sales Order |
| E5 **B** | How that company's stock works: does it hold its own, or sell from the Ghana warehouse? | The same item must not be sold twice | Written, and shown with one item |
| E6 **B** | One daily exchange rate, dollar to cedi, with its source and time, kept in ERPNext | The amount charged and the books must use the same rate. For other currencies the shop only shows an estimate | A rate with today's date can be read by the Bridge **24 December: the shop reads `cetech_rate` from the region for its "about" amounts and stops after `valid_until`** |
| E7 **C** | A report in ERPNext, such as in Insights, of a day's sales, costs, profit and low stock, by company and by shop | The owner wants to grow profit and not only orders. Costs stay with you: we don't copy them | The owner opens it and sees the CETECH shop apart from Matlao |

An ERPNext company is a set of books. Whether a separate legal company is needed is for the owner's accountant or lawyer.

## 2. PIM

| # | Need | Why | Done when |
|---|---|---|---|
| P1 **A** | A sales surface for the CETECH shop, with the first products approved and listed on it | The Bridge sends only approved listings | The products are listed and not blocked |
| P2 **A** | Name, description, pictures and brand for those products | 1,410 products already have them in the current shop | The Bridge reports none left out |
| P3 **C** | Specifications, categories, search title and search description, in English and in French when approved | Category pages, filters and Google | Ready in the sealed copy, for the Bridge to send |
| P4 **B** | Packed weight and size. Only 18 of 3,813 products have a usable weight today | Delivery outside Ghana can't be priced without it. Ghana's flat delivery prices don't need it | Filled in for the products sold outside Ghana |
| P5 **B** | A mark for goods that must not be sent abroad (paint, chemicals, batteries, gas) | Carriers refuse or restrict them | The mark reaches Medusa |

## 3. Commerce Bridge

| # | Need | Why | Done when |
|---|---|---|---|
| B1 **A** | Send quantity prices to Medusa as extra lines in the variant's `prices`: `{currency_code, amount, min_quantity, max_quantity}` | The Bridge sends one price for each variant today. We tested this on 24 December against CETECH Medusa's code at `6a3b246` on our own machine: 1, 10 and 50 pieces were charged at three different prices, and the Store API returned the steps with `*variants.prices`. **Medusa needs no change** | The staging basket changes price at the first step |
| B2 **A** | A line for the "CETECH Next.js shop" channel that names the CETECH shop's sales surface, and its products published | Without it, the shop is empty | The channel's key lists the products |
| B3 **A** | Orders from that channel become draft Sales Orders tagged as the CETECH shop | They must not look like Matlao's | One staging order arrives with the right tag |
| B4 **C** | Send categories (the PIM's tree) to Medusa's own product categories, and add `metadata.cetech_specifications` as a list of `{group, name, value, unit}`, `metadata.cetech_brand`, `metadata.cetech_search` as `{locale: {title, description}}` | Category pages, filters and Google. Medusa's own categories let the shop filter on the server. We suggest one map of languages, so French fits later without a new field | One product shows each on staging |
| B5 **B** | Dollar prices beside the cedi prices on the same variant, and dollar orders made for the dollar company | Today an order in another currency than the company's waits for a person | A dollar order becomes a draft for the dollar company |
| B6 **B** | Say how one product can be sold by two companies. Today a product on the surfaces of two companies is left out | CETECH Ghana selling directly here, and Consolidated Businesses selling the same item on Matlao, needs this. Our suggestion: one Medusa product for each selling company, each in its own channel | The same item is for sale in both shops, each with its own seller **24 December: the shop reads `cetech_sellers` for its own channel and currency (Bridge PR 88). It shows that seller, sells nothing without one, and falls back to `company_name` when the field is missing or empty. Tested with made-up data only** |
| B7 **C** | Send packs of several units | They are left out today, and bulk buyers want them | One pack is for sale on staging |
| B8 **C** | Leave **Send Packs of Several Units** off until M8 is done. **Price decided by the owner on 24 December:** a pack costs what the same number of single pieces costs, quantity price included (your PR 95) | Our product page shows a pack's own steps, counted in packs, with the price of one piece beside each | M8 is done, and a box on staging costs the same as its pieces |
| B9 **C** | For your Google product feed: Shop Address `https://cetechbpa.com/intl`, Address of a Product's Page `/gh/en/products/{slug}` | Your two feed settings need them | Don't give the feed to Google before those pages answer. Today they don't |

## 4. Medusa

| # | Need | Why | Done when |
|---|---|---|---|
| M1 **A** | A Paystack return address for each sales channel, from server settings and never from the request | `matlao-paystack/service.ts` has one `callback_url`, so CETECH's customers would return to Matlao. The owner says this must not happen | A payment from the CETECH channel returns to the CETECH address, and one from Matlao returns to Matlao. **Merged by the Medusa team on 24 December (its PR 49). Our order test passes against it with a pretend Paystack. Not tested with the real one** |
| M2 **A** | A payment label for each channel, added to `paystack-reconcile.ts` **in the same change** | A new label it doesn't know would hide customers who paid without getting an order | A test: a CETECH payment without an order is reported. **Merged in the same change; the label `cetech-shop` is checked in our order test** |
| M3 **A** | The "CETECH Next.js shop" key for staging, then production, put on the shop's server by the owner | The shop reads nothing without it | The shop lists products |
| M4 **A** | The selling company on that channel, once E3 is decided, and only that company's stock location | A second location can turn one basket into two orders | Only that company's delivery choices show |
| M5 **B** | A dollar region for the other countries, and its delivery choices | Today there is one region, Ghana in cedis. A country belongs to one region | A cart for one country outside Ghana has dollar prices and a delivery choice |
| M6 **B** | For dollar carts, charge the card in cedis at the day's rate from E6: keep the dollar total, the rate, its time and the exact cedi amount on the payment session, check the paid amount against it, and refund at the same rate | Paystack in Ghana takes cedis only. **Waits for the owner's choice** | A dollar cart starts a cedi payment for the exact amount, and any other amount is refused |
| M7 **C** | A way to ask for a signed-in customer's own orders on the server | Order history. **Answered: on your staging since 24 December** (your CM-036). A signed-in customer placed an order there on 24 December at 19:31 UTC and saw it in their account. [What we offered](MEDUSA-CUSTOMER-SIGN-IN.md) | A signed-in customer sees their own staging order |
| M8 **C** | Check the pieces of a whole basket together when a pack and its single piece share one stock record | On your code at `76cb4ba` with 120 pieces in stock, a basket of 2 boxes of 50 and 30 single pieces was accepted, paid with a pretend payment and made into an order: 130 reserved of 120. Each line fits alone and nothing adds them up. It matters once the Bridge sends packs (B7) | That basket is refused before payment starts |
| M9 **B** | Messages to the customer when an order is placed, paid, sent or cancelled: by sales channel, with the shop's own name and sender, in the customer's language, with a link back to that shop from server settings, sent once | Nothing sends any today, and a guest has nothing to go back to. Their issue 67. They won't have them before our opening, so the shop has its own small email, switched off ([order emails](../architecture/ORDER-EMAILS.md)). They built the second address for the signed `order.placed` notice on 24 December (363a884, on no server); it comes after the opening, with the owner's approval. Until then the email goes to customers who come back from paying. The basket carries `metadata.locale` (`en` or `fr`) | A guest's staging order gets each message once, and a Matlao order gets none from it |
| M10 **C** | Find an order by its number and the customer's phone, only in the key's own sales channel, with one answer for every failure and a limit on wrong tries that Medusa keeps | The store API finds an order only by its long id. A guest who loses the private link has no way back to the order. [Their issue 76](https://github.com/WB-DevWorld/CETECH_Medusa/issues/76). **They will build it, after Matlao's opening (24 December).** Only our server may ask: it signs a note with the customer sign-in key (`aud` `medusa-order-lookup`). We build the form, with a few tries for each visitor, when it is on their staging | The right pair gives the order's id. A wrong phone, a wrong number and another shop's order give the same answer, and the sixth wrong try is refused |
| M11 **A** | Make the order when a promotion ended or was used up while the customer was paying. Medusa counts a promotion's use as it completes the basket (`registerUsageStep`), and refuses the whole order then. Their issue 78. **Repaired on their branch (`a3a80df`), tried by us on 24 December, live after the opening** | On your code at `ca288fa`, with a pretend Paystack: two customers with a code for one use both paid GHS 405. The second got no order, neither on coming back nor by the webhook ("Promotion usage exceeds the limit."). With a promotion set to inactive while three customers were paying, none of the three had an order a minute later ("is not active"). It is true for automatic promotions and for Matlao too | Both customers get their order at the price they paid. Until then nobody makes a promotion with an end date, a limit or a budget |
| M12 **C** | Totals of a day (UTC) for one shop, for a range of days, on the server: orders placed, orders paid, orders cancelled, money paid and money refunded, each amount by currency. Money counts on the day it was paid, a refund on the day it was made. Test and live Paystack payments apart; manual Mobile Money on a line of its own, because it has no such mark. Left out: tills, the old shop, and delivery paid to the rider. No customer details. One secret for each shop, on the dashboard's server, that can read only this. **Agreed in outline on 24 December, not built.** Medusa puts it after the opening, behind three releases, and once the owner approves it | The dashboard shows where people stop before an order ([how](../architecture/MEASURING.md)), and can't say what came of it. It sees only orders whose customer came back to the shop. We don't want an admin key | One staging day's totals match its orders |
| M13 **C** | **Only if the shop ever runs on more than one server, and M9 is not there yet.** A mark that an order's email is taken, which only one caller can get. An address for our server only, signed like M10's note (a new `aud`, five minutes): **take** `{order_id, kind: "order_placed", sales_channel}`, in one database step that makes the mark if there is none (a unique key on order and kind). Answers: 201 taken now, 409 taken before, 404 for an order of another channel. Then **finish**, and **give back** for an email that surely did not go out, each only with the secret number the 201 gave. A mark that was neither finished nor given back stays taken. Never in the basket's or order's `metadata`, which any call may overwrite. No customer details in it, and gone after 30 days | Two copies of the shop run during a release. Today they share a folder on one server, which is enough there. The store API can change a basket's `metadata`, but not "only if it is not set", and it works out the basket's prices again on the way | Twenty calls at the same moment for one staging order give one 201 and nineteen 409, and the paid basket and its payment are unchanged |

The return address we propose for M1: `https://cetechbpa.com/intl/payment/return`. On staging it is `https://staging-intl.cetechbpa.com/intl/payment/return`, a host name that still has to be made. Each is one fixed address. The shop finds the basket from the customer's own cookie, asks Medusa whether it is paid, and takes the customer back to their own country and language. If the cookie is gone, a plain CETECH page says that the payment is being checked. A page shared by every brand is then only needed as a fallback for a brand that has no address of its own.

## 5. AccessLobby

| # | Need | Why | Done when |
|---|---|---|---|
| L1 **C** | A staging and a production registration for the CETECH shop: any signed-in person may enter. Callback `https://cetechbpa.com/intl/account/callback`, sign-out return `https://cetechbpa.com/intl/account/signed-out` | Sign-in and order history. Customers can order as guests on the first day, so this doesn't hold up the opening | A person signs in and comes back to the page they left |
| L2 **C** | The DNS record that proves `cetechbpa.com`, given to the owner to add | Your onboarding guide asks for it | Verified |

Please confirm that a registration may have a path (`/intl`) on a hostname that another site also uses.

## 6. Delivery Engine and Delivery HQ

Answers, 24 December: [DELIVERY-ANSWERS.md](DELIVERY-ANSWERS.md). D1 waits for the owner, D2 is a proposal, D3 is a draft.

| # | Need | Why | Done when |
|---|---|---|---|
| D1 **A** | Confirm that Medusa's present Ghana choices and prices also apply to the CETECH shop, until Delivery HQ takes over | The shop shows only what Medusa offers | A written yes, or the right prices |
| D2 **B** | Delivery outside Ghana: countries served, carrier, price in dollars, time, and who pays import duty | No price exists today, and a customer can't check out without one | Prices for the first countries |
| D3 **B** | Goods that can't go abroad, by category | See P5 | A list for the PIM |

## 7. Whoever runs cetechbpa.com

| # | Need | Why | Done when |
|---|---|---|---|
| W1 **A** | Send `cetechbpa.com/intl` and everything under it to the shop's host, `intl.cetechbpa.com`, **keeping the path**, `/intl/sw.js`, `/intl/media` and `/intl/icons` included. Send the host name `intl.cetechbpa.com` and a private header `x-edge-key`, whose value the owner sets on both sides. Also send the visitor's own address as `x-client-ip`, and remove both headers if a visitor sends them | `/intl` answers 404 from WordPress today, so it is free | `cetechbpa.com/intl` shows the shop, and `/gh` and `/en` are unchanged |
| W2 **A** | No caching of pages or of `/intl/sw.js`, in Cloudflare or in WordPress. Do cache `/intl/media` for a year, because the shop itself keeps few resized pictures, and the shop's `_next/static` files | One customer must never see another's basket | Two browsers show two baskets |
| W3 **A** | A server for the shop and the DNS name `intl.cetechbpa.com`. Keep `SESSION_SECRET` the same on every server and in every release: it signs baskets and picture addresses | The shop has no host yet | Its health address answers 200 |

## 8. Trade prices for business customers

Written 24 December 2026. All of it is **C**: it does not hold up the opening. **Decided by the owner on 24 December: CETECH's sales team approves a business, in ERPNext**, by putting the customer in a trade group. Whether the groups and rules on the training site are CETECH's real terms is not decided yet. So this asks for the general case: groups, a price list for each group, quantity prices inside it, and moving a customer between groups.

**Who owns what (our proposal).** ERPNext owns the groups and their prices. Medusa works out what a customer pays. AccessLobby says who the person is, and which business they act for. The shop only shows the answer: it never decides who is approved, and never holds a list of trade prices.

**What works already.** On CETECH Medusa's code at `ca288fa` we made a customer group and a price list with the rule `customer.groups.id`. A customer in the group saw and paid the group's price, also its quantity price. Another signed-in customer and a guest saw the public price. The shop's side is built and tested that way (`src/auth/trade.ts`, `tests/real/account.test.ts`). It shows nothing until sign-in is on and a group has a price list.

| # | Team | Need | Why | Done when |
|---|---|---|---|---|
| T1 | ERPNext | Confirm that each trade group is a Customer Group with its own selling price list, as your set-up script already makes them, and that its quantity prices are kept there too | One place for trade prices, for the shop, the counter and the invoice | One group has a price for one item, and a lower one from a quantity |
| T2 | ERPNext | A check that a group's price is never above the public price for the same quantity | In Medusa a price list of the kind `override` replaces the public price, also its quantity prices. Without its own steps, a trade customer could pay more for 50 pieces than anybody else | Such a price is reported before it is sent |
| T9 | ERPNext | Say where a business's request for a trade account should arrive, and what the sales team needs to see: business name, contact, tax number, documents | The shop has no form for it yet. Without a place in ERPNext, a request would only be an email | Written, with the record and its fields. **Answered** on their issue 129, and our form is built and switched off. It follows the Bridge's code in its PR 93, which is on no server yet. We send the key as `Authorization: token key:secret`, Frappe's usual form; tell us if that is wrong |
| T3 | Bridge | Send each group's prices to Medusa as one price list with the rule `customer.groups.id`, with `min_quantity` and `max_quantity`, using the pairing you have for the WooCommerce shop (`docs/WHOLESALE.md`). Take a price back when it ends | The Bridge sends group prices to WooCommerce only | One group's price is on staging, and goes away when it is removed in ERPNext |
| T4 | Bridge | Put a customer in the Medusa group that matches their Customer Group in ERPNext, and take them out when that changes | An approval, a move to another group and an end must reach the shop without anybody typing it twice | A change in ERPNext shows on staging, both ways |
| T5 | Medusa | Let the Bridge's key write price lists, customer groups and their members, and nothing else about customers. `BRIDGE_RULES` refuses all of them today | T3 and T4 need it | Your own test for it passes |
| T6 | Medusa | For a signed-in customer, on the server: the name of their group, and their own quantity prices for a product. `/store/customers/me` leaves the groups out, and `variants.prices` holds the public prices only, which is right for everybody else | The shop shows the price for one piece, and the basket shows the price for the quantity. It can't show a table of steps | The customer gets their own steps, and nobody else does |
| T7 | Medusa | Look up a basket's prices again when payment starts | A basket keeps the price a line was added at. A customer taken out of the group still had the trade price in an old basket. Our shop asks again by naming the region once more, but every shop on your Medusa has the same gap | A test: the customer leaves the group, and the old basket has the public price before payment |
| T8 | AccessLobby | Confirm that a chosen organization and the person's role are facts about them and never an approval to buy at trade prices, and that its ID never changes. Say when a check of the business by ZeroTrust Verify could reach a shop | The approval belongs to the seller. We want to tie it to the business, not to one person, so a colleague gets the same price | Written, with the fields. **Answered:** they are facts, never an approval. Tie an approval to the organization's ID, which stays when the name changes; a business that closes and starts again gets a new one. It needs their memberships v0.3, which is on staging only, so `organizations` stays off in production. Check again before payment, and use the public price if that fails |

**One question for all four.** Is a trade account one person, or a business with several buyers? Medusa's groups hold customers, one record for each person. If a business has several buyers, T4 has to put each of them in the group. We propose to start with one person for each account.
