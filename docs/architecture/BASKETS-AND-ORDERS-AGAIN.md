# Baskets and orders again

What a customer can do with a basket or an order besides paying. **Built, and switched off in every shop.** Each part has its own switch in the shop's record, which the platform owner can tick in the dashboard. All of it works without scripts.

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

## Buying an order again

The page of an order, by its [private link](ORDER-EMAILS.md#the-private-link) or in the account, has one button that puts its goods in the basket.

- The page asks Medusa what can be bought today. A product that is sold out, or not sold here any more, is named beside the button. When there are fewer left than were ordered, the button takes what is there and the page says so.
- Prices are today's, never the order's.
- What is in the basket already stays. The basket is shown afterwards.
- Whoever has the order's link can press it too. The goods go into their own basket.
- When Medusa doesn't answer about the products, or nobody can pay in the page's country, the order shows without this part.

## Asking to return something

The page of an order has a form for a return: which goods, how many of each, one reason (changed my mind, does not work, not what I ordered, too late, damaged on arrival), how the goods are (not here yet, unopened, opened or used, damaged) and a note. A request that leaves out how the goods are is taken all the same. Staff get it as an email at the shop's own address, the `email` of the record's `brand`.

**It is a question, and the page says so.** It promises no refund and no return, and asks the customer to keep the goods until staff answer. Nothing changes in Medusa. When staff agree, a person refunds in Medusa's admin and records no return there ([the steps](CUSTOMER-SUPPORT.md#a-return-step-by-step)). A shop that keeps [its questions in the dashboard](CUSTOMER-SUPPORT.md#the-list-in-the-dashboard) finds the request there, and the customer follows it on a page of its own.

| | |
|---|---|
| Who may ask | Whoever has the order's private link, or the signed-in customer whose order it is. The email says which of the two it was |
| The email to staff | Order number and day, goods, reason, note, and the language the customer reads. An answer to it goes to the email address of the order. No name, postal address or phone number: staff find those in Medusa |
| "We have your request" | Only when the mail service has said yes. Otherwise the page says that nothing was sent, gives back what was typed, and shows the shop's phone and email |
| What was typed, after a request that didn't go out | Goes back to that browser only, in an encrypted cookie, for 15 minutes. Somebody else with the order's link sees an empty form. A very long note may have no room; the page then says so and asks for it again |
| The same form twice | Is one email. When the line drops in the middle of sending, staff may see two, with the same message number |
| Limits | 3 requests a day for one order, 1,000 letters in the note, never more pieces than were ordered. The day is kept with the [marks of the order emails](ORDER-EMAILS.md#where-the-marks-are) |
| Not shown | When `orderEmails`, its password or the shop's email address is missing, for an order that was cancelled or refunded, and half a year after the order |

Any other question about an order goes through [the help page](CUSTOMER-SUPPORT.md). How long goods may come back is in the shop's page `returns`, which the form links to. The form doesn't count the days, because the shop isn't told when goods arrived. In a [closed shop](PUBLISHED-SETTINGS.md#closing-a-shop) the form of the private link still works.

**Why not Medusa's own `POST /store/returns`.** Read in Medusa 2.24.3's code (`create-complete-return.js`): that call doesn't ask. It makes the return at once and books a delivery for it, so it needs a delivery choice for returns, which we have none of, and it leaves staff nothing to decide. It is right for a shop that accepts every return by itself.

## Switching it on

In the dashboard, the platform owner ticks them under Countries and payment, in "Baskets and orders again", and publishes. The shop's server follows that only for shops in [`SETTINGS_MAY_SELL`](PUBLISHED-SETTINGS.md). Or in the shop's record, in the server's file:

```json
"shareBasket": true,
"buyAgain": true,
"returnRequests": true
```

Leave one out to switch it off. A tick that is taken off leaves the file's own setting in charge. The links to baskets that people have already then answer 404. `returnRequests` also needs [`orderEmails`](ORDER-EMAILS.md#switching-it-on) and `brand.email`. Before it is switched on, somebody must read that mailbox every working day.

In the code: `src/lib/shared-basket.ts`, `src/components/catalogue/today.ts`, `src/components/basket/share.tsx`, `src/components/again.tsx`, `src/lib/returns.ts`, `src/components/returns.tsx`. Tests: `tests/web/again.test.ts`, `tests/web/account.test.ts`, `tests/unit/shared-basket.test.ts`, `tests/unit/return-draft.test.ts`.
