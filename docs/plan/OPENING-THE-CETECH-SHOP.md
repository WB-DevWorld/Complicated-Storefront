# Opening the CETECH shop

This page is about our own switches. Who does what on the day, across all teams, is in [the opening day](OPENING-DAY.md).

The shop's record is [`config/cetech.json`](../../config/cetech.json). Nothing about CETECH is in the code. As it stands, it shows products everywhere and lets nobody pay. `tests/real/live-record.test.ts` runs it as it is on Medusa's real code, and then places an order with payment opened.

**Paying the rider is off** (`delivery.ways` holds only `"order"`) until staff and riders have their written steps. Staging has it on. The contact, delivery and privacy pages, with their links, come once the owner has approved the words.

## Before Ghana can pay

| Step | How to see that it is done |
|---|---|
| Medusa sends CETECH's customers back to `https://cetechbpa.com/intl/payment/return` | A test payment on the CETECH channel returns there. Medusa's code can do this since 24 December; its server needs `PAYSTACK_CETECH_CALLBACK_URL`, and refuses CETECH's payments until it has it. **Until a test payment returns here, `payments` stays empty** |
| `cetechbpa.com/intl` reaches this app, with the path kept and the private header added | The country page shows, and `/gh` is unchanged |
| The server has `MEDUSA_URL`, `CETECH_MEDUSA_KEY`, `CETECH_EDGE_KEY` and `SESSION_SECRET` | `/healthz` answers 200 and products show |
| The owner says go after one real order and its refund | Written in the status file |

How to release, switch the path on and go back: [the hosting runbook](../runbooks/HOSTING.md).

When the Bridge sends several sellers (`cetech_sellers`), also put the id of the shop's Medusa sales channel in `medusa.salesChannelId`. It differs between staging and production. Without it the shop names no seller for those products.

Then change two lines in the record:

```json
"checkoutCountries": ["gh"],
"payments": [{ "provider": "pp_matlao-paystack_paystack", "label": { "en": "Card or Mobile Money", "fr": "Carte ou Mobile Money" }, "hosts": ["checkout.paystack.com"] }]
```

To stop payment at once, empty `checkoutCountries` and restart. Orders already placed are in Medusa and are not touched.

## Another country

It needs its own Medusa region, prices and a delivery choice. Goods leave from the country in `medusa.shipsFrom`. In any other country a customer can order only a product whose PIM answer to "Can it be sent abroad?" is yes. No answer counts as no. Then add it to `checkoutCountries`, and to `seo.indexedCountries` when its version is ready for search. A country without a region shows the prices of `priceCountry`, once Medusa has that region, and can't pay.

## Not built yet

Manual Mobile Money. Built but not in use: sign-in and order history (switched off), the operator dashboard (not online), and specifications and category pages (empty until the Bridge sends them). An unfinished paid basket is completed by Medusa's own Paystack message or by the customer pressing "Check again"; this app has no timer of its own.

The French words were written by a machine. A French speaker must read them before a French-speaking country can pay.
