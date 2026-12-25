# Customer support

How a customer gets an answer from a shop, before buying, while waiting and afterwards. **The help page is built, and switched off in every shop.** The list of requests in the dashboard is not built yet ([what comes next](#what-comes-next)).

## The help page

Each shop has its own, at `…/help`, linked from the foot of every page. It works without scripts, in English and French.

| Part | Where it comes from |
|---|---|
| Phone, WhatsApp, email | `brand` in the shop's record |
| Opening times | `signals.place` ([trust and service](TRUST-AND-SERVICE.md)). Not shown when left out |
| "We answer within … hours" | `support.answerHours`. **It is a promise**: count nights and days off, or leave it out |
| Common questions, with a search | The questions blocks in the shop's own pages and articles. Staff write them once, there. Each links to its page |
| About an order | How to reach an order, and the shop's pages `delivery` and `returns` |
| Write to us | The form below |

Search engines don't list the page: its answers stand in the shop's own pages. A [closed shop](PUBLISHED-SETTINGS.md#closing-a-shop) keeps it, because customers still wait for their goods.

**Before buying,** each product page asks "Do you have a question about this product?" and opens the form with the product filled in. The WhatsApp button beside the price stays. **After buying,** the page of an order has "Get help with this order". To send goods back there is [a form of its own](BASKETS-AND-ORDERS-AGAIN.md#asking-to-return-something).

## Writing to the shop

The customer chooses what it is about, and gives a name, a message, and an email **or** a phone number. Nobody needs an account. Staff get an email at the shop's own address, the `email` of its `brand`.

| | |
|---|---|
| The answer | Answering the email answers the customer. With a number only, the email says to call or write, with a WhatsApp link when the number starts with `+` |
| Which order | From an order's own page the number comes locked in the link, and the email says so. A number that was typed proves nothing: the email tells staff to make sure whose order it is before they say anything about it |
| "We have your message" | Only when the mail service has said yes. Otherwise the page says that nothing was sent, gives back what was typed, and shows the other ways |
| What was typed, when it didn't go out | Back to that browser only, in an encrypted cookie, for 15 minutes. A very long message may have no room; the page then says so |
| The same form twice | Is one email |
| Limits | 8 messages a day from one email or number, 400 a day for a shop, 2,000 letters. Each copy of the shop counts for itself |
| Programs that fill in forms | A box that people don't see. Whoever fills it in is told "sent", and nothing is sent |
| Other shops | A message only ever goes to the address of the shop it was written in. A locked order number from one shop means nothing in another |

The customer's words are marked line by line in the email, so they can't pass for the shop's own. The page asks people never to send a card number, a PIN or a code.

## Switching it on

In the shop's record, in the server's file:

```json
"support": { "answerHours": 24 }
```

`"support": {}` promises no time. The form also needs [`orderEmails`](ORDER-EMAILS.md#switching-it-on) with its password, and `brand.email`. Without them the page shows the rest, and products and orders don't link to it. The dashboard has no box for this yet; a shop's record from there leaves the file's `support` as it is.

Before switching it on: somebody reads that mailbox every working day, and the shop's privacy page says that messages arrive there.

## Who owns what

Proposed to the other teams on 25 December 2026, and **not answered yet**: [ERPNext, issue 189](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/189) and [Medusa, issue 92](https://github.com/WB-DevWorld/CETECH_Medusa/issues/92).

| | |
|---|---|
| Customers' messages and their answers; a request to return, and staff's yes or no | This repository, for each shop |
| Goods that came back, the shelf, the credit note | ERPNext, which has a draft of it |
| Money back | Medusa, by a person |
| Helpdesk, an app in ERPNext's image that nobody has set up | ERPNext's, for work inside the company |

## What comes next

1. One list of requests for each shop in the dashboard: messages, returns, answers, notes, who has it, how long customers wait, ready-made answers.
2. A private page where the customer follows the conversation, and says whether it helped.

Until then the mailbox is the list. It counts no answer times and shows nobody who has taken what.

In the code: `src/lib/help.ts`, `src/components/help.tsx`, `src/settings/support.ts`, `src/text/help.ts`, `help/` below `src/app/s/`. Tests: `tests/web/help.test.ts`, and the page in every design in `tests/access/designs.test.ts`.
