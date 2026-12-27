# Customer support

How a customer gets an answer from a shop, before buying, while waiting and afterwards. **Built, and switched off in every shop.** Two parts, each with its own switch: the [help page](#the-help-page), and the [list of questions in the dashboard](#the-list-in-the-dashboard), where staff answer. Tested with both apps, two shops and a pretend mail service; no real customer or staff has used it.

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

## The list in the dashboard

With `support.list`, what customers write goes to the dashboard, under "Customers' questions". Requests to return goods and [requests for a price](BUYING-AS-A-BUSINESS.md#asking-for-a-price) stand in the same list, from the shops that take them. So do requests for [what the shop doesn't have](ASKED-FOR.md), which also have a page of their own.

| | |
|---|---|
| Who may | Whoever has the permission `support.answer` in that shop: owner, administrator, store manager, order manager and customer support |
| The list | Who waits, urgent ones first and then the longest. How many wait longer than the shop promises, the usual time to a first answer, and how many said that it helped. No names |
| One question | The whole conversation, name and contacts, earlier questions of the same person, the order and whether its number was checked. The shop's history says who opened it, and never names the customer |
| Staff can | Answer, start from a [ready-made answer](#automatic-and-ready-made-answers), write a note that only staff see, give it to a colleague, mark it as urgent, close it and open it again. The owner can delete it |
| Two people at once | When the customer wrote something new while somebody was answering, the answer is refused until they have read it |
| Staff's mailbox | Gets a notice with the number and what it is about. Not who wrote, or what |
| When the dashboard is away | The whole message goes to the mailbox, as without the list. The customer is told "we have it" only when one of the two said yes |

**The customer** gets a private page for the conversation, `…/help/talk/<link>`, sees each answer there, writes again, and says whether it helped. Whoever has the link can read it; the number that staff and emails name opens nothing. It never shows notes or the names of staff. With an email address the answer comes by email too.

**The shop's server sends those emails,** because the password of its mail stays there. It asks the dashboard every 15 seconds. The dashboard lets one server take each answer, so there is never a second email. When the mail service says no, staff see "did not go out" with a button to send it again. When nobody knows, they see that too, after ten minutes.

### Automatic and ready-made answers

- **Automatic:** the common questions on the help page come from the shop's own pages, and are there before the form. Nothing answers a customer's message by itself.
- **Ready-made:** each shop's own list, under "Ready-made answers". A person chooses one, changes it and sends it.

### A return, step by step

The page leads from one step to the next, and each step is one button ([how](STAFF-WORKFLOW.md)): agree or refuse, tell the customer, the goods are here, paid back, tell the customer and close. After a decision the request waits for us until somebody has written to the customer. "Returns under way" lists those that wait for goods or money. "Correct a step" goes back. The customer sees it on their page. **It moves no goods and no money.** For whoever receives the goods, as ERPNext's team asked, the page also says what the customer answered about them (not arrived yet, unopened, opened, damaged), the day staff agreed, and how they come back (brought or collected). Beside an agreed return the page lists the steps, as Medusa's team gave them: check the goods; refund in Medusa's admin, with the request's number in the note, and record no return there; put the goods back in stock and make the credit note in ERPNext. An order of which nothing was sent is cancelled instead, which pays everything back.

## Switching it on

In the dashboard: Shops, the part "Help". Whoever may change the shop's look can do it, and it follows a publish. Or in the shop's record, in the server's file:

```json
"support": { "answerHours": 24, "list": true }
```

| | |
|---|---|
| `"support": {}` | The help page. It promises no time |
| `answerHours` | The promise, and what counts as late |
| `list` | Keeps messages in the dashboard. Needs the dashboard online, with `SETTINGS_URL` and `SETTINGS_KEY` on the shop's server |

The form also needs [`orderEmails`](ORDER-EMAILS.md#switching-it-on) with its password, and `brand.email`. Without them the page shows the rest, and products and orders don't link to it.

**The back end can keep the list instead of the dashboard,** which is switched off. The pages stay the same: [how it is switched](BACK-END.md#how-what-customers-ask-is-switched).

Before switching it on: somebody reads what comes in every working day, and the shop's privacy page says what is kept and where. **Not decided yet, for the owner:** how long conversations are kept. Until then nothing is deleted by itself.

## Who owns what

Proposed to the other teams on 25 December 2026, and agreed the same day by [Medusa's team](https://github.com/WB-DevWorld/CETECH_Medusa/issues/92) and [ERPNext's team](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/189).

| | |
|---|---|
| Customers' messages and their answers; a request to return, and staff's yes or no | This repository, for each shop |
| Goods that came back, the shelf, the credit note | ERPNext, which has a draft of it |
| Money back | Medusa, by a person. Only a refund: a return recorded there would put the goods on sale before ERPNext has them |
| Helpdesk, an app in ERPNext's image that nobody has set up | ERPNext's, for work inside the company |

In the code, the shop: `src/lib/help.ts` (the form), `src/lib/requests.ts` (the dashboard, the private link, the emails), `src/components/help.tsx`, `src/settings/support.ts` (what the two say to each other), `src/text/help.ts`. The dashboard: `dashboard/src/requests.ts`, `dashboard/src/components/requests.tsx`, `dashboard/src/app/requests/`. Tests: `tests/web/help.test.ts`, `tests/access/designs.test.ts`, `dashboard/tests/requests.test.ts`, and both apps together in `dashboard/tests/support.test.ts`.
