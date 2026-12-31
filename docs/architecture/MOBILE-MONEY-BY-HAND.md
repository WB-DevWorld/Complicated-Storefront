# Mobile Money sent by hand

The customer sends the money from their own phone, gives the transaction ID and a screenshot, and staff confirm that it came. **Built, and off in every shop.** Tested with CETECH Medusa's real code on a throwaway database, with staff confirming and rejecting. Never used with real money, and not on staging. Medusa's half is in its [MANUAL-MOMO.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/MANUAL-MOMO.md).

It is not the same as Mobile Money through Paystack, where Paystack confirms the payment by itself.

## The rule

**The order comes first and the money after it, so an order proves nothing.** Medusa makes the order when the button is pressed and keeps the goods for 15 minutes. The shop calls it paid only when Medusa says `confirmed`, or that the order's payment was taken. `stateOf()` in `src/lib/momo.ts` is the one place that decides.

| The customer sees | When | What they can do |
|---|---|---|
| Now send the money | The time runs | See amount, number and name; send ID and screenshot; ask once for 15 more minutes, in the last 5; read that they can simply leave, and the order ends by itself |
| We are checking your payment | The proof was sent | Look again. The page also asks by itself every 30 seconds |
| Your payment is confirmed | Staff found the money | Follow the order |
| The order's page, with "Refunded" | Staff stopped the order after confirming it. Medusa only writes that down: **staff send the money back by hand** | Contact the shop |
| We could not confirm your payment | Staff rejected it. Their reason shows | Contact the shop, or put the goods in the basket again |
| This order was cancelled | The time is over, or somebody cancelled the order | The same. No number to pay is shown any more |

## What it touches

- **The page** has the order's [private address](ORDER-EMAILS.md#the-private-link) and `/pay`, so it opens on any device and without scripts. It shows nothing about the person, and only the last four characters of the transaction ID. Whoever has the link can send the proof, and nothing they send makes an order paid.
- **`…/order`** leads there instead of saying thank you. The order's link and the account say "Not confirmed yet".
- **The order email** says that the order isn't paid. Such orders aren't counted as orders, nor their goods as sold, and their pages don't offer a return.
- **The dashboard** no longer counts an order as "Paid, to pack" when its payment is only authorized.
- **The screenshot and the ID** go to Medusa and are neither kept nor logged here. A picture must be PNG, JPEG or WebP by its first bytes, up to 3 MB. A browser with scripts makes a larger one smaller first.
- **It is for cedis only,** so a basket in another currency isn't offered it.

## Switching it on

Only the owner decides. The dashboard can't switch it on, not even for a shop in `SETTINGS_MAY_SELL`: only the server's own file can. A test fails when a file in `config/` names it.

1. **Whose account takes the money.** The account chosen so far belongs to another company than the seller. That needs an answer from the owner and their accountant first.
2. **From when delivery is counted.** The shop promises days counted from payment. For this way to pay, nobody has said whether that is when the customer sends the money or when staff confirm it.
3. Medusa's team has answered the two findings of 26 December about staff's side. They were reported to them in private, as their security page asks.
4. Medusa's server has the account's name and number, and its seed has run. Staff know [their steps](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/STAFF-GUIDE-MOMO-AND-DELIVERY.md).
5. The privacy page says that a screenshot of the payment is asked for, and who sees it.
6. In the shop's record, under `payments`, without `hosts`:

```json
{ "provider": "pp_momo_momo", "label": { "en": "Mobile Money from your own phone" } }
```

7. Try it on staging: one order confirmed, one rejected and one left alone for 15 minutes.

Without that part it is off again. Orders that wait for money keep their page.

## Limits to know

- No message tells the customer that staff have confirmed: they look at the page.
- Medusa knows Sundays but no public holidays, so on a holiday it promises a check that may not happen.
- A customer can't cancel a waiting order at once. It holds its goods until the time is over. Ask Medusa's team before switching this on.
- The French words were written by a machine.
