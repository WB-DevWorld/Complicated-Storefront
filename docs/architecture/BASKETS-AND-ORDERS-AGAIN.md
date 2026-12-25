# Baskets and orders again

What a customer can do with a basket or an order besides paying. **Built, and switched off in every shop.** Each part has its own switch in the shop's record. The dashboard has no tick for them yet. All of it works without scripts.

## Sending a basket to somebody

One person picks the goods and another pays: a foreman and an office, a child and a parent. The basket page has "Send this basket to somebody", with a button for WhatsApp and the link to copy.

| | |
|---|---|
| The link holds | Which products and how many. Not the sender's basket, name, address or prices |
| Opening it | Shows the goods at today's prices and stock, and changes nothing. WhatsApp opens every link for its preview, so only the button may act |
| The button | Puts the goods in the basket of the person who opened it. What they had already stays, and the page says so first |
| What can't be had | Is named above the list. A quantity above the stock shows how many are left |
| Who may see it | Anybody with the link: it tells no more than the shop's own product pages. Search engines are told to leave it out |

**Why it is not signed.** There is nothing in it to protect. Every part is checked for its form, everything is looked up again in Medusa, and the shop decides price and stock when the button is pressed. So the link also works after `SESSION_SECRET` changes.

**Limits.** At most 50 different products; a larger basket shows no link. Opening such links counts with quick orders: 60 a minute from one address. The country and language are the sender's, and the page has the usual way to change them.

## Switching it on

In the shop's record, in the server's file:

```json
"shareBasket": true
```

Leave it out to switch it off: the links that people have already then answer 404.

In the code: `src/lib/shared-basket.ts`, `src/components/catalogue/today.ts`, `src/components/basket/share.tsx`. Tests: `tests/web/again.test.ts`, `tests/unit/shared-basket.test.ts`.
