# A brand's own orders, customers and products

How the dashboard shows each brand its orders without showing it anybody else's. Code: `dashboard/src/orders.ts` and `dashboard/src/components/orders.tsx`. **Built, and off until two settings are typed on the dashboard's server.** **VERIFIED** on 25 December 2026 against a pretend Medusa that answers wrongly on purpose (`dashboard/tests/orders.test.ts`), and once by hand against CETECH Medusa's real code (2.24.3) with made-up orders.

## Why it is here

The free Medusa has no roles: whoever may come into its admin sees every brand's orders and customers, and can change them. So brands get no login there. The dashboard asks Medusa itself, with one key that never leaves its server, and gives each person only their own shops' part. It keeps no copy: every page is asked again. The [back end can ask for it](#asked-through-the-back-end), switched off today.

## Who sees what

| | Orders, customers, products, days | The file (CSV) |
|---|---|---|
| Platform owner | Every shop | Yes |
| `orders.see`, `customers.see`, `products.see` in a shop | That list of that shop, and nothing else of it. Amounts only with `money.see` | No |
| `orders.download` in a shop | Orders, customers and amounts of that shop | That shop |
| Everybody else | No (403) | No |

The rule is `seesOrders` in `dashboard/src/access.ts`. Closing a shop to customers changes nothing here: its orders stay readable.

## How one brand's orders are kept from another's

1. The sales channel comes from the shop's **public** record, under Connections, which only the platform owner can change. A draft counts for nothing.
2. Medusa is asked for that channel only.
3. Every order that comes back is checked again: the same channel, and the shop's short name in `metadata.storefront`, which the shop writes on each basket. The code doesn't trust Medusa's filter.
4. Another brand's order answers 404, word for word like one that doesn't exist.

| The order | Who sees it |
|---|---|
| This channel, this shop's mark | The shop |
| This channel, another shop's mark | Not this shop |
| This channel, no mark, and no other shop uses the channel | The shop |
| This channel, no mark, and another shop uses the channel too, even in a draft | The platform owner only |

A shop without a sales channel, or one that isn't public, shows only the reason. **Give each brand a sales channel of its own.** Shops of one company may share one, as CETECH's do on staging.

**Moving a shop to another channel leaves its older orders behind** in this view, because they carry the old channel. They stay in Medusa.

## What is on the screens

- **Orders:** newest first, 25 at a time, by status or by order number. One order shows its products, amounts, delivery choice, payment, contact and address. An order made without a mark says so.
- **Customers:** name, email, how many orders and the last one, from this shop's orders only. Medusa's own customer record is never asked, because it is one record for all brands.
- **Products:** those of the channel, with state, the price for one, and the stock of the stores that serve this channel. Prices for a quantity, a group or a sale don't show. One product also shows which parts of its page are there, thin or missing, and "What their pages lack" adds that up for the newest 300 products on sale (looked at again every five minutes), names the products that lack a chosen part, and gives the same as a file with one line for each thing to do. Only whether a part is there leaves the server, never the value: a product's notes can hold what the brand paid for it. The product is asked for by its number, and then checked to be in this shop's channel, the same as an order.
- **The first page:** paid orders that wait to be packed, and the orders and money of the last seven days, for people who may see that shop's orders.
- **Day by day:** orders and money by currency. It is what was ordered, not what was paid, and not the books.
- **The file:** the orders of the last 7, 30, 90 or 365 days. A cell that a spreadsheet would run as a formula gets a quote mark in front, so a phone number such as +233… has one too. With too many orders for one file it says so and gives none, never a part that looks whole.

One question looks at the newest 2,000 orders at most. The list goes on from there; customers and days say that they are incomplete.

## What stays in Medusa, and why

This part only reads, and says on each order what comes next and where to press it: [leading staff through the work](STAFF-WORKFLOW.md#orders). Sending, cancelling, paying back and changing an order are done in Medusa, by the people who run the platform. They move money, stock and the books in ERPNext, and Medusa would write each of them down under the dashboard's key instead of the person's name. A brand asks the platform for them.

## Personal data

- Nothing is stored here, and answers are never cached (`private, no-store`).
- The log says only that Medusa failed, for which kind of question, and with which status. No address, name or order.
- `noted()` in `orders.ts` writes a line in the shop's history before somebody sees one order, the customers or the file. The brand's owner reads it there. It holds no customer's name.
- The addresses are `/api/shops/<number>/orders`, `/orders/<id>`, `/orders.csv`, `/customers`, `/products`, `/product-pages.csv` and `/order-counts`, for signed-in staff only.

## Switching it on

Until it is done, the platform owner reads these steps on the pages themselves, and everybody else that they have nothing to do.

1. In Medusa's admin, make a user only for the dashboard, and with it a **secret API key** under Settings. Not the Bridge's user or key: Medusa here holds those to the Bridge's own calls.
2. On the dashboard's server, type `MEDUSA_URL` (an address that this server can reach) and `MEDUSA_ADMIN_KEY`. Only the owner types that key. Start the dashboard again.
3. Check that each public shop has its sales channel under Connections.
4. Give people a role that sees orders, such as Order manager or Fulfilment staff: [the roles](BRANDS-AND-STAFF.md#roles).

**The key can do everything in Medusa,** because Medusa has no smaller one. The dashboard uses it only to read, but whoever steals it could change orders. It stays on the server, and a new one replaces it at once: make the new key, type it, then revoke the old one. To switch the screens off, empty either setting.

One dashboard reads one Medusa. A shop whose own Medusa is another one shows no orders here.

## Asked through the back end

**Built, and switched off.** With `orders` in `BACKEND_PARTS` the dashboard asks `sales` in [the back end](BACK-END.md) for orders and no longer Medusa: the list, one order, customers, days, the file, the first page, and the report on referral partners while the dashboard keeps those itself. Staff see the same, and nothing is moved or kept. Code: `backend/src/sales/staff-orders.ts`.

- **The dashboard still decides who may see what,** hides amounts and writes the history. It sends the shop's sales channel and short name along.
- **The back end holds the shops apart too.** It asks Medusa for that channel only and checks each order that comes back. Medusa itself gives one order to whoever knows its number, so its list is asked first whether the channel has it. An order of another shop is never read whole. The dashboard then checks once more.
- **Names, addresses and phone numbers pass through.** They are in no table and no log of the back end. Only what the pages need is passed on: the rest of an order's notes stays behind.
- **While the back end is away,** the pages say "The orders can't be reached right now", and never show an empty list. While Medusa is away or refuses the key, they say what they said before.
- **Products are still asked by the dashboard itself,** so `MEDUSA_URL` and `MEDUSA_ADMIN_KEY` stay on it. The button "Open this order in Medusa" needs the address too.

**Switch on:** the back end runs with the same `MEDUSA_URL` and `MEDUSA_ADMIN_KEY`, `BACKEND_URL` and `BACKEND_KEY` are set, and `orders` is added to `BACKEND_PARTS`. **Go back:** take the word out. **Not tried yet** against the real Medusa. Until the old code goes, what a list needs of an order is changed in both places.

`dashboard/tests/orders-elsewhere.test.ts` compares every page both ways, and `TEST_BACKEND=1` runs `orders.test.ts` through the back end.
