# Building a storefront on this Medusa

Only for this backend. First read in its code at `1dfe477` on 23 Dec 2026, and corrected on 25 Dec for `f57be45` (Medusa 2.24.3). The calls, answers and refusals to build on are in Medusa's [STOREFRONT-GUIDE.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/STOREFRONT-GUIDE.md), written for any shop; where it differs from this page, the guide wins.

## What stopped a second shop, and where it stands

| Gap on 23 Dec | On 25 Dec |
|---|---|
| One Paystack return address, for Matlao | **Done** ([PR 49](https://github.com/WB-DevWorld/CETECH_Medusa/pull/49)). Each shop has its own, typed by the owner on Medusa's server. A shop without one is refused Paystack; it is never sent to Matlao |
| Every payment labelled `matlao-shop`, and a check that knew only Matlao's labels | **Done** in the same change. Yours is `cetech-shop`, and the paid-without-order check knows it |
| One region: Ghana, cedis | **Still true.** Dollars and several sellers are built, switched off and not merged ([PR 54](https://github.com/WB-DevWorld/CETECH_Medusa/pull/54)) |
| Categories not sent | The Bridge can send them; its key is allowed to **after the opening** ([issue 53](https://github.com/WB-DevWorld/CETECH_Medusa/issues/53)) |
| A third shop | Still needs a code change for Paystack ([issue 86](https://github.com/WB-DevWorld/CETECH_Medusa/issues/86), after the opening) |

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
- Before Medusa's January release (`c72c2a7`, [issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63)), a pack and loose pieces in one basket can sell more than the stock. Packs stay off until that release is on production.
- Since that release Medusa leaves same-day delivery out of its choices while it can't arrive today. Before, only the shop did.
- A product appears only after the Bridge sends it **and** a person publishes it. An empty shop is usually this, not a fault.

## Basket and delivery

- A withdrawn product may still be in a saved basket. Adding it or raising its quantity answers an error that starts `Not sold in this shop`; removing it always works. Tell the shopper which item, and offer to remove it.
- Read delivery choices for **the basket**, and again after every change: large orders get free delivery, so the amount moves. Show `type.description`, because it carries the timing. Never write delivery prices in the storefront. On staging, `metadata.cetech_delivery` also carries the area and the time to pay by; `closed_weekdays` is the weekly closed day, and `closed` is kept for a list of holidays (built, not merged). A missing field means unknown, not "none".
- Show tax from `GET /store/carts/:id/tax-split`. Use `code`, and show whatever lines come back. The list may be empty.

## Payment and order

1. Show the full total, delivery included, before the pay button.
2. Start the payment session. If it answers 400 "An offer in this basket has changed or ended", read the basket again and show the new total (on staging; on production with its next update). Otherwise send the shopper to the address in `data.paystackTxAuthorizationUrl`.
3. When they return, call `POST /store/carts/:id/complete`. The browser's return proves nothing.
4. The answer has a `type`. `order` means the order exists; `cart` means it is **not finished**: show why, and let them try again.
5. After a timeout, call it again. The same basket gives the same order (read in Medusa 2.24.0's code).
6. Finish unfinished baskets from your server as well, for shoppers who close the page after paying.

**Manual Mobile Money** gives an `order` **before** any money arrives. Keep it as "waiting for payment" until its status is `confirmed`. The shopper has 15 minutes, one extension, and must send a transaction ID and a screenshot. See [MANUAL-MOMO.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/MANUAL-MOMO.md). It is not planned for your opening: this shop starts with Paystack.

**When Medusa does not answer:** Matlao gives each call 15 seconds and then says that nothing was charged. That is true only **before** the payment starts. After it, say that you are checking the payment.

**Production has three servers.** When one is lost, saving can pause for some seconds (6 to 30 in the rehearsal, up to 30 on the real servers on 24 Dec). Try reads again quietly. Repeat a write only when it is safe to repeat.

## Customers

- AccessLobby owns who a person is. Since 24 Dec your server can sign a short note for a signed-in customer and get Medusa's customer token for it: orders and addresses then belong to that person ([SHOP-SIGN-IN.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/SHOP-SIGN-IN.md), CM-036). It is on at staging, and off on production until your production key is there and the owner says yes.
- Don't use Medusa's own email and password accounts. The weakness named here before (CVE-2026-154363) is repaired since 24 Dec (2.24.3), and requests to transfer an order stay closed.
- An order id alone is not permission to see an order.

## Returns

The rule for the Matlao shop is settled: 14 days for a change of mind, hair only if unopened; wrong, faulty or late items covered. No system has a returns **flow** yet. Do not promise one in the interface. For CETECH's own shop the owner gave a temporary rule (CM-042); who pays when goods are faulty or wrong is still open.
