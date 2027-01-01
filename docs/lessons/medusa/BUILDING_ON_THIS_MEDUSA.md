# Building a storefront on this Medusa

Only for this backend. First read in its code at `1dfe477` on 23 Dec 2026, corrected on 25 Dec, on 28 Dec for the January release `c72c2a7`, and on 31 Dec and 1 Jan for `d40421a` (Medusa 2.24.3). The calls, answers and refusals to build on are in Medusa's [STOREFRONT-GUIDE.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/STOREFRONT-GUIDE.md), written for any shop; where it differs from this page, the guide wins.

## What stopped a second shop, and where it stands

| Gap on 23 Dec | On 28 Dec |
|---|---|
| One Paystack return address, for Matlao | **Done** ([PR 49](https://github.com/WB-DevWorld/CETECH_Medusa/pull/49)). Each shop has its own, typed by the owner on Medusa's server. A shop without one is refused Paystack; it is never sent to Matlao |
| Every payment labelled `matlao-shop`, and a check that knew only Matlao's labels | **Done** in the same change. Yours is `cetech-shop`, and the paid-without-order check knows it |
| One region: Ghana, cedis | **Still true.** Dollars and several sellers are on production since 28 Dec, switched off (CM-037) |
| Categories not sent | The Bridge can send them; its key is allowed to **after the opening** ([issue 53](https://github.com/WB-DevWorld/CETECH_Medusa/issues/53)) |
| A third shop | Can be added by a setting since 28 Dec (CM-051, [issue 86](https://github.com/WB-DevWorld/CETECH_Medusa/issues/86)) |

## Brands, channels and keys

- A **sales channel** decides which products a shop can sell. A **publishable key** belongs to a channel. "CETECH Next.js shop" is yours.
- **Recommendation:** one channel and one key for each brand. The server chooses them from the address the visitor used. Never accept a channel or brand from the browser.
- **Recommendation:** put the brand and the region in the key of every cache, for pages and data. Otherwise one brand's prices can be served to another.
- Link each channel to the **selling company's** stock location only. A second location adds its delivery choices, and one basket can become two orders (LL-013).

## Catalogue

- Read products with a region, or prices are missing. Prices are in the main unit (cedis, not pesewas) and include tax. Hide a variant without a price.
- Page through the list. Do not copy Matlao's limit of 1,000 products.
- Product and variant ids are stable and safe to keep in links and baskets. Names and handles can change.
- `metadata.company` is the seller. `metadata.owner_name` is the business that owns the goods.
- **All product metadata is public.** Never ask a team to put something private there.
- Tried on Medusa 2.24.3, and easy to get wrong (LL-070): with a sale and quantity prices together, the lower one is charged. You can't read when a sale ends. Listing by `category_id` leaves out child categories. You can't filter by metadata. Part quantities are rounded without a word. A stock change does not move `updated_at`, so a copy you refresh by date misses it.
- Before Medusa's January release (`c72c2a7`, [issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63)), a pack and loose pieces in one basket could sell more than the stock. The release is on production since 28 Dec.
- Since that release Medusa leaves same-day delivery out of its choices while it can't arrive today. Before, only the shop did.
- A product appears only after the Bridge sends it **and** a person publishes it. An empty shop is usually this, not a fault.

## Basket and delivery

- A withdrawn product may still be in a saved basket. Adding it or raising its quantity answers an error that starts `Not sold in this shop`; removing it always works. Tell the shopper which item, and offer to remove it.
- Read delivery choices for **the basket**, and again after every change: large orders get free delivery, so the amount moves. Show `type.description`, because it carries the timing. Never write delivery prices in the storefront. On staging, `metadata.cetech_delivery` also carries the area and the time to pay by; `closed_weekdays` is the weekly closed day, and `closed` lists the days without delivery (on production since 28 Dec; missing until the company has a list). A missing field means unknown, not "none".
- **Sort a basket's lines yourself,** by `created_at` and then by id. Medusa promises no order; your team saw it, and in our test 18 of 30 baskets came shuffled (29 Dec).
- Since 30 December each delivery on an **order** says its kind in `metadata.cetech_delivery.type`, such as `delivery-next-day` or `pickup` (CM-070). Use it, not the words of the name. Older orders don't have it.
- Show tax from `GET /store/carts/:id/tax-split`. Use `code`, and show whatever lines come back. The list may be empty. The mixed-up lines that your team found on 28 December are repaired on staging and production since 30 December; a basket that was already wrong is put right by its next change.

## Payment and order

1. Show the full total, delivery included, before the pay button.
2. Start the payment session. If it answers 400, read `code`: `total_changed` means that a price or an offer moved, so read the basket again and show the new total; `no_price` means that a product has no price any more, so offer to remove it; `no_delivery` means that the choices must be shown again. Otherwise send the shopper to the address in `data.paystackTxAuthorizationUrl`.
3. When they return, call `POST /store/carts/:id/complete`. The browser's return proves nothing.
4. The answer has a `type`. `order` means the order exists; `cart` means it is **not finished**: show why, and let them try again.
   **Declined is not the end** (LL-079). The shopper may still pay on the page that is open. Say "not paid yet", never "failed for good", and ask Medusa again before you start another payment.
5. After a timeout, call it again. The same basket gives the same order (read in Medusa 2.24.0's code).
6. Finish unfinished baskets from your server as well, for shoppers who close the page after paying.

**After a refund** an order's `total` falls, down to 0, while its lines and their taxes keep the full amounts. Show `total` + `credit_line_total` as what was ordered, and the refund on a line of its own. The amounts of the lines come only when you also ask for the order's `total`. Tried on 28 Dec with Medusa 2.24.3.

**"Cancelled" is not "paid back"** (LL-091). Tell a customer that money is on its way only when the refund itself is there.

**Manual Mobile Money** gives an `order` **before** any money arrives. Keep it as "waiting for payment" until its status is `confirmed`. The shopper has 15 minutes, one extension, and must send a transaction ID and a screenshot. See [MANUAL-MOMO.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/MANUAL-MOMO.md). It is not planned for your opening: this shop starts with Paystack.

**When Medusa does not answer:** Matlao gives each call 15 seconds and then says that nothing was charged. That is true only **before** the payment starts. After it, say that you are checking the payment.

**When the shopper doesn't come back, the order takes at least 5 seconds.** Medusa keeps Paystack's message that long before it acts on it (LL-109). If the shopper comes back in that time, your call makes the order, and the message later changes nothing. Tried on 1 January on a throwaway copy, 0 to 6 seconds after the message: always one order, one payment and the stock counted once. So calling again is safe.

**If you ever ask for two addresses,** one for who pays and one for who receives: both stay whole on the order, but "find your order" (`POST /store/orders/lookup`) knows only the receiver's phone. The payer's answers 404. Today you send one address for both, so nothing is wrong. Tell us before you change it.

**Medusa's sentences may change; its codes should not** (LL-102). "Not enough stock" will be said in plainer words once [pull request 116](https://github.com/WB-DevWorld/CETECH_Medusa/pull/116) is released. Go by `code` or `type`, and tell us which words your code still looks for.

**When many buy at once** one Medusa changes one basket after another. With 50 shoppers on a test machine the steps took 3 to 5 seconds, and about 1 with two Medusas ([pull request 118](https://github.com/WB-DevWorld/CETECH_Medusa/pull/118), not merged). Until then fewer calls for each press help most, as you found too.

**Production has three servers.** When one is lost, saving can pause for some seconds (6 to 30 in the rehearsal, up to 30 on the real servers on 24 Dec). Try reads again quietly. Repeat a write only when it is safe to repeat.

## Customers

- AccessLobby owns who a person is. Since 24 Dec your server can sign a short note for a signed-in customer and get Medusa's customer token for it: orders and addresses then belong to that person ([SHOP-SIGN-IN.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/SHOP-SIGN-IN.md), CM-036). It is on at staging, and off on production until your production key is there and the owner says yes.
- Don't use Medusa's own email and password accounts. The weakness named here before (CVE-2026-154363) is repaired since 24 Dec (2.24.3), and requests to transfer an order stay closed.
- An order id alone is not permission to see an order. Since 28 Dec Medusa answers another shop's basket or order like an unknown id (404, CM-065). Which **person** may see it is still for your server to decide. A customer record is one for all shops.

## Returns

The rule for the Matlao shop is settled: 14 days for a change of mind, hair only if unopened; wrong, faulty or late items covered. No system has a returns **flow** yet. Do not promise one in the interface. For CETECH's own shop the owner gave a temporary rule (CM-042); who pays when goods are faulty or wrong is still open.
