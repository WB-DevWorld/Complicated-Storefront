# Selling in dollars outside Ghana

How a shop sells to a country that its goods don't leave from: dollar prices, the exact amount charged, import duty, addresses, and what must be true before one such country opens. **The shop's part is built, and off in every real shop. The parts of ERPNext, the Bridge and Medusa are not built.** 28 December 2026. Tried with a pretend Medusa and made-up rates only: never with a real dollar order, a real payment or a real parcel.

## What is decided, and what is not

**Decided by the owner, 24 December 2026.** Every country gets its own version of the shop. Outside Ghana a separate company sells, in US dollars. Prices also show in the country's own currency, at an accurate rate. The delivery service deals with export tax and routes.

**Open. Only the owner can decide these:**

| Question | What hangs on it |
|---|---|
| How are dollars taken? Either a dollar price charged in cedis at the day's rate, or an account that takes dollars | The payment part of this page. [Paystack](https://support.paystack.com/en/articles/2130690) lets only businesses in Kenya and Nigeria accept dollars, and pays a business in Ghana in cedis (read 28 December 2026) |
| Which countries first, with which carrier and prices | [The proposal](../plan/DELIVERY-ANSWERS.md) names three countries |
| Who pays import duty in each: the customer on arrival, or we, inside the price | What the customer is told before paying, and the price |
| Does the selling company exist, with its own books, bank account and tax number? | Without it no dollar order has an owner. The owner opens dollars in January 2028 only if it is ready |
| What the law allows | **UNKNOWN.** The Bank of Ghana has rules on prices and invoices in foreign currency. [A news report of August 2025](https://gna.org.gh/2025/08/bank-of-ghana-tightens-rules-on-foreign-currency-invoicing-exempts-expatriates-and-non-residents/) says that they allow them only for expatriates and non-residents. We have not read the notice itself. A lawyer has to say whether we may charge customers abroad this way, and whether a person in Ghana may be shown dollar prices |

## What the customer sees

1. **Prices in dollars,** and beside them "about" so much in their own currency, with the day of the rate. The "about" amount is never charged.
2. **Only goods that may travel can be bought.** The product needs a yes in the PIM (`cetech_handling`). No answer is a no.
3. **An address as their country writes it.** A list of states for the United States and of provinces for Canada, a county that may stay empty for the United Kingdom, and a postal code that is checked in all three.
4. **Import duty in plain words,** in the basket and before payment: either "you may have to pay it to the carrier" or "it is in this total".
5. **The least and the most that the goods of one order may be worth,** when the country has such a limit. The basket says so, and the order can't be paid until it fits.
6. **The exact amount that will be charged,** when that is another currency than the price. One more page before the payment page names the amount, the rate and its day, and says that their bank may add a fee.

Everything works without scripts, in English and French. The French was written by a machine.

## The rules

**Closed until somebody decides.** A country that the goods don't leave from can't pay until it stands in the shop's `abroad`, also when it is in `checkoutCountries` and has a region in Medusa. So a new dollar region in Medusa opens nothing by itself.

**Only the server's own file opens a country.** `abroad`, `payments[].currencies` and `payments[].chargedIn` never follow the dashboard, whatever `SETTINGS_MAY_SELL` says.

**A way to pay names what it takes.** Abroad only ways whose `currencies` hold the basket's currency are offered. A payment company that can't take it would refuse the customer at the last step. The names of ways to pay at the foot of the pages follow the same rule, and are left out where nobody can pay yet (`src/components/catalogue/pay-marks.tsx`).

**The amount comes from Medusa.** The shop never works out what a card is charged. It only checks the amount it is given against the basket's total and the rate it is given. If anything is missing or doesn't fit, nobody is sent to pay, and the log says `charge_unclear`.

## The settings

In a shop's record. `src/settings/abroad.ts` and `src/lib/config.ts` check them.

```json
"abroad": { "us": { "duties": "customer", "goodsFrom": 20, "goodsTo": 800 } },
"payments": [{ "currencies": ["ghs", "usd"], "chargedIn": "ghs" }]
```

This is an example, not a proposal: the amounts are made up, and a real way to pay has its other fields too.

| Setting | Means |
|---|---|
| `abroad.<country>.duties` | `customer`: they pay the carrier on arrival. `shop`: it is in the price. Required |
| `goodsFrom`, `goodsTo` | What the goods may be worth, in the currency of the country's prices, after discounts and without delivery. Optional |
| `payments[].currencies` | The currencies a basket may have for this way. Left out: every basket at home, none abroad |
| `payments[].chargedIn` | What the card is really charged in. When it isn't the basket's currency, the page with the exact amount comes first |

The code is in `src/lib/abroad.ts` (the rules), `src/lib/regions.ts` (states and postal codes), and the page `src/app/s/[storefront]/[country]/[lang]/checkout/amount/page.tsx`.

## The amount on the payment

**A proposal to Medusa's team, [sent on 28 December 2026](https://github.com/WB-DevWorld/CETECH_Medusa/issues/86#issuecomment-8151927009). They [accept the names](https://github.com/WB-DevWorld/CETECH_Medusa/issues/86#issuecomment-8152021034) and build nothing until the owner has chosen how dollars are taken.** When a dollar basket is charged in cedis, the payment session's `data` carries:

```json
"cetech_charge": { "currency_code": "ghs", "amount": 1234.56, "rate": 12.3456, "rate_date": "2028-01-10" }
```

- `amount` is in whole cedis with pesewas after the point, like Medusa's other amounts. It is exactly what the payment company is asked for.
- `rate` is cedis for one dollar, and `rate_date` its day. It is the rate from ERPNext that the books use too (E6 in [the requests](../plan/REQUESTS-TO-TEAMS.md)).
- `amount` is the basket's total times the rate, rounded once. The shop refuses it when the two are a whole cedi or more apart.
- When the basket or the day's rate changes, the session is made anew. Medusa accepts no other amount than this one, and refunds at this same rate.
- **Only Medusa writes it.** Whoever begins a payment can send `data` of their own, also from a browser. Medusa throws away any `cetech_charge` that comes from outside. It works out the cedis itself, from the rate that the Bridge sends with its last valid day, and writes its own.
- A payment divided among several sellers works in the basket's own currency only. A dollar basket charged in cedis can't be divided yet.
- More has to change in Medusa than this field: captures, refunds and its check for paid baskets without an order count in the basket's currency today.

For the last five the shop relies on Medusa. It can't check them.

## Rates for "about" amounts

`ratesUrl` in the shop's record. The shop reads three forms of answer: rates under a `base`, under a `base_code`, or as a list of rows with `date`, `base`, `quote` and `rate`. Rates older than 48 hours are not shown. ERPNext's own rate, when it is on the region (`cetech_rate`), wins over the market's.

**RECOMMENDED:** [Frankfurter](https://www.frankfurter.dev/docs/). It is free, needs no key, may be used commercially, collects central banks' rates and [covers the cedi](https://frankfurter.dev/currencies/ghs/). It promises no uptime, but we could run it ourselves. **Not tried:** the place where we build can't reach it, so our reader was tested with made-up rows in its documented form.

## What each team owes

Codes are those of [the requests](../plan/REQUESTS-TO-TEAMS.md), where "done" is described. Medusa's team was [asked again on 28 December](https://github.com/WB-DevWorld/CETECH_Medusa/issues/86#issuecomment-8151927009). The others wait until the ERPNext team's own opening is over.

| Who | What |
|---|---|
| ERPNext | The dollar company with its price lists, warehouse and tax rule for exports (E4), how its stock works (E5), one daily rate (E6) |
| PIM | Packed weight and size (P4), a yes or no to travelling abroad (P5) |
| Bridge | Dollar prices on the same variant, dollar orders for the dollar company, the rate on the region (B5), a seller for each channel and currency (B6) |
| Medusa | A dollar region with delivery choices (M5): on staging after its January release, with a delivery choice added by hand, because delivery in dollars isn't built. Charging in cedis with `cetech_charge` (M6, only if the owner chooses that way) |
| Delivery Engine | Countries, carrier, prices and times (D2), goods that can't travel (D3) |

Nothing here may be built on several sellers for one product until the ERPNext team sends the exact fields.

## Opening one country

In this order, on staging first:

1. The owner has answered the five questions above for this country.
2. Medusa has a region with the country, dollar prices and a delivery choice. The products say that they may travel. **The prices come first, then the region:** Medusa's team makes one region for every country except Ghana. Without a region a visitor abroad reads that we sell only in Ghana. With one, and no prices, they find a shop without prices.
3. The payment company has said in writing that it takes foreign cards for us, and in which currency.
4. The delivery, returns and privacy pages say what holds for this country: duty, times, and who pays for sending goods back.
5. Put the country in `abroad` and `checkoutCountries`, and the currency in `currencies`, with `chargedIn` if it applies.
6. Place one test order. Compare the amount on the payment page, in Medusa and in ERPNext's draft order. Refund it, and compare again.
7. A country where people read French needs a French speaker's yes to the words.
8. On production, one real order by our own staff, and its refund. Then `seo.indexedCountries`.

**To close it again,** take the country out of `checkoutCountries`. People can still look and see prices. That needs a release, because the record is part of the image. [To stop payment at once](../plan/OPENING-THE-CETECH-SHOP.md#the-steps-each-with-its-own-yes), for every country, is quicker.

## What is still missing

| Gap | Effect |
|---|---|
| [The order email](ORDER-EMAILS.md) doesn't repeat who pays import duty | The customer read it before paying, but doesn't have it in writing |
| `deploy/ready-to-sell.mjs` checks only the first country that may pay | A second country without prices isn't noticed before opening. Check it by hand |
| Returns from abroad have no rule: who pays, and to which address | Decide before the first country opens |
| Weight isn't checked by the shop | Medusa's delivery choices must refuse a parcel that is too heavy |
| Nobody has looked at the new page on a real phone, and screen readers weren't tried | Do it on staging |
