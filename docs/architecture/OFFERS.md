# Offers of outside businesses

How a business that isn't one of our own companies puts a product on sale, in somebody's store or in its own: what is kept, who sees it when, and what waits. The code is `backend/src/catalogue/`.

**State, 28 December 2026: built and tested on one computer, switched off, on no server.** Sending to Medusa is tried against a local copy of ours. The seller's own pages, the store's page for looking at offers and the page of a store that sells its own goods are there. Which businesses, stores and seller places there are, and whether a place may sell now, comes from the [registry](BACK-END.md).

**What it is not.** Our own companies' products come from the PIM and ERPNext through the Bridge. They are never entered here, and an outsider's goods never go into the PIM or ERPNext.

## What is kept

| Table | One row is |
|---|---|
| `products`, `versions` | A thing and its exact forms (red, size M). Only an id that lasts, and whose page it is |
| `said` | One value that somebody gave for one detail. Rows are only added. The newest counts |
| `sources` | One moment when somebody gave values: who, when, and how (typed, or from a file) |
| `offers`, `offer_versions` | One seller's promise to sell a product in one store: price, stock, own codes, state |
| `figures` | Each price and count a seller ever gave. Rows are only added |

**Why there is no column for colour or power.** All teams agreed that no new product record is built before shop staff have entered twenty real products ([the decision](../decisions/every-kind-of-product.md)), except what can't be added later: ids that last, and where each value came from. So only those are here. The editor takes what no offer can do without: name, description, brand, pictures, and for each version its name, barcode, own code, price and number of pieces. After the trial a detail is one more line in `backend/src/catalogue/codes.ts`, with the PIM's code.

**A detail has five answers:** a value; none; doesn't apply; the source doesn't say; and no row, which means that nobody looked. `taken_back` puts it back to "nobody looked". The first editor gives only a value or takes it back.

## From draft to shop

1. The seller makes a **draft**. Nobody else sees it, the store's owner neither.
2. The seller **asks**. What is missing is said at once: a name, a description, a picture, a price and a count for each version, and a name for each version when there are several.
3. A person of the store **looks**, and lets it be shown or sends it back with words. Without that, nothing of an outside business is ever shown.
4. On sale, **prices and stock count at once**. New words, pictures and versions wait for another look, and shoppers go on seeing what was let through. So nobody gets a harmless page approved and changes it afterwards.
5. The seller can pause it, put it back, or end it for good.

A taken-off version stays, because orders name it. Its code is free again. Two people who change the same offer never overwrite each other: the second is told to load it again.

**Only new goods, by the piece.** The database refuses another condition, because a used phone would look new. Whether goods may be sold at all (medicine, for example) is judged by the person who looks: no list of forbidden kinds is built yet.

**Where the store looks:** the dashboard's page **Sellers' offers** (`dashboard/src/offers.ts`), for whoever has the permission `offers.decide` in that shop: owners, administrators, store managers and product managers. It shows what waits, the longest first, and beside each change what shoppers see now. A seller's picture opens only as a part of an offer that waits in that shop. The page is there when `BACKEND_PARTS` on the dashboard names `catalogue`, and it shows a shop whose short name the registry knows as a store.

**Where the seller works:** the tab **Offers** of their place at `/selling` (`dashboard/src/selling-offers.ts`, and `components/selling-offers.tsx` and `selling-offer-form.tsx`). Whoever has the right `offers.edit` there writes, and `offers.see` alone only shows. An owner has both. At each request the back end is asked what the person may do there, and the place comes from its answer, never from the page. It needs both `sellers` and `catalogue` in `BACKEND_PARTS`.

- **Money and language** come from the store's record: the money of the countries where people may pay, and the language of its product texts.
- **Pictures** are drawn again like those of staff, so no place or camera of a phone stays in them. 15 MB at most, and 300 a day for each seller, counted by the running server. They are in no list of the shop's own pictures.
- **A count is sent only when somebody typed one.** Else each new price would put back pieces that were sold since.
- **Asking the store saves first**, so nothing that was typed is lost or left out.

**Where a store adds its own products:** the page **Products** of the store, at `/business/<store>/products`, for a business that opened a store of its own. It is the same list and form, and the goods are offers at the store's own place (`own` in the registry). It needs `registry` and `catalogue` in `BACKEND_PARTS`.

- **Nobody else has to look.** Whoever has `offers.edit` and `offers.decide` in the store presses **Save and put on sale**, and later **Save and show to customers**. Who may only write asks, and one of them presses it. Saving alone changes the price and the pieces, and never the words that customers read.
- **The back end decides here itself.** `POST /catalogue/own` takes the person and the store, and answers which place it is and what they may do. `POST /catalogue/own/release` asks again, and reaches only the store's own place.
- **A store of the platform owner's own companies** has no products here. The page says that they come from the PIM, and the back end refuses to put one on sale.
- **The store's plan says how many products** it may have ([plans](PLANS.md#what-a-plan-limits)). On sale, paused and waiting count.

**A new seller has a limit** of offers at once, which the store sets ([registry](BACK-END.md)). What is on sale, paused or waiting for the store counts. It is looked at when the seller asks and again when the store lets a new offer through, never for a change of one that is on sale.

## Rules, and what enforces them

| Rule | Enforced by |
|---|---|
| Nobody reaches another business's rows, whatever a query forgets | Row rules in the database (`backend/migrations/catalogue/0001_offers.sql`). A transaction says for whom it works. `backend/tests/catalogue.test.ts` tries every table |
| The store's owner sees an offer only once its seller has asked | The same rules |
| What was said is never changed or deleted | The area's role has no right to |
| Whose a place is comes from the registry, never from the question | `Offers.at` and `Offers.in`. A wrong number is answered like a missing one: 404 |
| The history names no price and no word of the seller. A draft that the store never saw isn't in it, not even by name | `Offers.note`, and the test |

**Known limit.** Once an offer was let through, the database would also give the store's owner the seller's newer words that wait. Our code doesn't show them before the seller asks.

## In Medusa

Each change that shoppers can notice asks the [engine](BACK-END.md#how-something-is-made-in-medusa) to bring Medusa to what the store let through (`backend/src/engine/kinds/offer.ts`). The offer is a product of its own in the store's sales channel, and each place has one shipping profile, so that every seller's delivery is chosen and paid.

- **Not on sale is a draft there:** paused, ended, or a place that may not sell. It is published last, when prices and counts are set.
- **Who sells it** is in the product's `metadata.core`: `place` is the id of the seller's place, `seller` its name, for "Sold by" in the shop. A place that gets another name has its offers sent again.
- **The product code** that customers and search engines read is the seller's own (`metadata.core.code` of the variant), or none. Medusa's `sku` is our id of the version, because two sellers may use the same number and Medusa has each `sku` once.
- **Staff see that same code** on an order's page and in the list of products (`codeOf` in `dashboard/src/page-facts.ts`), or none, and never our id. A version that was deleted in Medusa since shows no code on its old orders.
- **What a customer asks for** goes to ERPNext only when it isn't an outside business's ([how](ASKED-FOR.md#sent-to-erpnext-by-itself)).
- **The Delivery Engine still gets our id** as the product code of a trip with an outside business's goods. It needs a code that is there and that no two goods share, and the seller's own is neither. No customer or shop staff see it.
- **Pictures** are Medusa's own `images` and `thumbnail`, as `own:///<fingerprint>/<handle>.webp`. Only the shop can open that: it fetches the bytes from the dashboard once and serves its own copies (`src/media/own.ts`), and search engines get the shop's address too. Medusa copies the first one to basket and order, so the dashboard never deletes a picture, also not after the offer has ended. In [the search over all stores](SEARCH-ALL-STORES.md) each picture comes from the address of the store that sells the product.
- **A version that is taken off stays there without a price**, so nobody can buy it. Without it Medusa couldn't send an order that names it. A change that forgets a version which Medusa has is refused, because Medusa would delete it.
- **A count is set once.** A seller says how many pieces lie on the shelf, those sold and not yet sent included. Medusa takes off what is sent. A new price must not put sold pieces back, so Medusa's version remembers which count it has. Typing the same number again is a new count. **A gap that is left:** when Medusa goes away between setting a count and remembering which it was, the next try sets it again, and pieces sold in between come back on the shelf.
- **What is left** comes back to the seller's page from the last look of [the area `stock`](STORE-REVIEWS.md#how-stock-is-read), so it needs `STOCK_SECONDS`, and shows from the second visit on. The page says how old it is. A number older than the seller's own last count isn't shown.
- **When Medusa refuses it**, the offer is `stuck`, and the reason is in `catalogue.offers.refused` for the platform's staff.
- **A checkout that has begun can still be finished** after a pause: Medusa looks only at the stock then. The seller sends it, or it is paid back.
- **One product in two stores** isn't possible yet. The version's id is the `sku`, and Medusa has each `sku` once.

Odd things of Medusa 2.24.3 that cost time are in [lessons learned](../../LESSONS_LEARNED.md#a-new-version-of-a-product-that-medusa-never-counted).

## What other areas use

| | |
|---|---|
| `offerChanged` with `{ offer }` | Said in the transaction of every change that shoppers can notice |
| `Offers.shown(ids)` | What anybody may see of each offer. One that may not be seen is left out, also when its place may not sell |
| `Offers.after(id, limit)` | Offers on sale in the order of their ids, to go through all of them |

`matched` is false for every offer: nothing decides yet that two sellers offer the very same thing. `inStock` is the last count the seller gave. Medusa keeps the real one, and the page of a product should ask Medusa. `item` is Medusa's number, null until the offer is there: before that it can't be bought.

## What is left

| | Waits for |
|---|---|
| More details, by kind of product; what each store can sell | The trial with twenty products |
| Many products from a file; joining the same product of two sellers | After those |
