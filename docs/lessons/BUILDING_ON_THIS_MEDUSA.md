# Building a storefront on this Medusa

Only for this backend, as read in its code at `1dfe477` on 23 Dec 2026 (Verified unless marked). The contract in force is [MATLAO-STOREFRONT-CONTRACT.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/MATLAO-STOREFRONT-CONTRACT.md). It is written for Matlao, and its addresses work for any channel, but **ask the Medusa team to agree a contract for yours** before relying on it.

## Stops a second shop today

| Gap | What would happen | What to ask for |
|---|---|---|
| One Paystack return address, for Matlao ([service.ts](https://github.com/WB-DevWorld/CETECH_Medusa/blob/1dfe477/src/modules/matlao-paystack/service.ts)) | Your customers would return to Matlao after paying | A return address for each channel |
| Every shop payment is labelled `matlao-shop` (same file) | Your payments would be counted as Matlao's, in alerts too | A label for each channel |
| The paid-without-order check knows only Matlao's labels ([paystack-reconcile.ts](https://github.com/WB-DevWorld/CETECH_Medusa/blob/1dfe477/src/lib/paystack-reconcile.ts)) | Once you have your own label, a customer who paid without getting an order would go unseen | Add your label to the check **in the same change** |
| One region: Ghana, cedis | No other country can be priced or paid | A region for each country, with its currency, tax and payment method. ERPNext must supply prices and tax too |
| Categories and specifications are not sent by the Bridge | No real category pages or filters | A request to the Bridge team |

These are requests to the Medusa and Bridge teams, for after the launch. Your status file already lists most of them.

## Brands, channels and keys

- A **sales channel** decides which products a shop can sell. A **publishable key** belongs to a channel. "CETECH Next.js shop" and its key exist; nobody uses them.
- **Recommendation:** one channel and one key for each brand. The server chooses them from the address the visitor used. Never accept a channel or brand from the browser.
- **Recommendation:** put the brand and the region in the key of every cache, for pages and data. Otherwise one brand's prices can be served to another.
- Link each channel to the **selling company's** stock location only. A second location adds its delivery choices, and one basket can become two orders (LL-013).

## Catalogue

- Read products with a region, or prices are missing. Prices are in the main unit (cedis, not pesewas) and include tax. Hide a variant without a price.
- Page through the list. Do not copy Matlao's limit of 1,000 products.
- Product and variant ids are stable and safe to keep in links and baskets. Names and handles can change.
- `metadata.company` is the seller. `metadata.owner_name` is the business that owns the goods.
- A product appears only after the Bridge sends it **and** a person publishes it. An empty shop is usually this, not a fault.

## Basket and delivery

- A withdrawn product may still be in a saved basket. Adding it or raising its quantity answers an error that starts `Not sold in this shop`; removing it always works. Tell the shopper which item, and offer to remove it.
- Read delivery choices for **the basket**, and again after every change: large orders get free delivery, so the amount moves. Show `type.description`, because it carries the timing. Never write delivery prices in the storefront.
- Show tax from `GET /store/carts/:id/tax-split`. Use `code`, and show whatever lines come back. The list may be empty.

## Payment and order

1. Show the full total, delivery included, before the pay button.
2. Start the payment session and send the shopper to the address in `data.paystackTxAuthorizationUrl`.
3. When they return, call `POST /store/carts/:id/complete`. The browser's return proves nothing.
4. The answer has a `type`. `order` means the order exists; `cart` means it is **not finished**: show why, and let them try again.
5. After a timeout, call it again. The same basket gives the same order (read in Medusa 2.24.0's code).
6. Finish unfinished baskets from your server as well, for shoppers who close the page after paying.

**Manual Mobile Money** gives an `order` **before** any money arrives. Keep it as "waiting for payment" until its status is `confirmed`. The shopper has 15 minutes, one extension, and must send a transaction ID and a screenshot. See [MANUAL-MOMO.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/MANUAL-MOMO.md). It is switched off until staging tests are finished.

**When Medusa does not answer:** Matlao gives each call 15 seconds and then says that nothing was charged. That is true only **before** the payment starts. After it, say that you are checking the payment.

**Production has three servers.** When one is lost, saving can pause for some seconds (6 to 30 in the rehearsal). Try reads again quietly. Repeat a write only when it is safe to repeat.

## Customers

- Medusa holds no customer accounts for these shops. AccessLobby owns who a person is, so a storefront's order history must be asked for on the server, for the signed-in person only. How has not been designed: agree it with the Medusa team.
- Do not turn on Medusa's own customer accounts. This version has a known weakness for them (CVE-2026-154363, fixed in 2.24.2), and the update is waiting until after the launch.
- An order id alone is not permission to see an order.

## Returns

The rule for the Matlao shop is settled: 14 days for a change of mind, hair only if unopened; wrong, faulty or late items covered. No system has a returns **flow** yet. Do not promise one in the interface, and ask the owner whether your brands use the same rule.
