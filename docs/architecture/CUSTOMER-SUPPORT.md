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
| Limits | 8 messages a day from one email or number, 400 a day for a shop, 2,000 letters. Counted [over all copies that share a store](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts), otherwise by each copy |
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

**The shop's server sends those emails,** unless [the back end does](#sending-the-answers-from-the-back-end), because the password of its mail stays there. It asks the dashboard every 15 seconds. The dashboard lets one server take each answer, so there is never a second email. When the mail service says no, staff see "did not go out" with a button to send it again. When nobody knows, they see that too, after ten minutes.

**When a reply between the two servers gets lost.** Each try has its own mark. If the shop's server never hears whether it may send an answer, it asks again with the same mark for up to an hour, and only that server is told yes. If it sent the email and its report got lost, it repeats the report, never the email. This is kept in memory: a server that stops in between leaves "nobody knows". The page with all requests names every request whose last answer did not go out, or of which nobody has known for ten minutes, until somebody writes an answer or a note. An email can still go out twice in one case: it arrived, the report did not, and staff press "Send it again" and it is sent before the report comes. That is why the button says that nobody knows.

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

Before switching it on: somebody reads what comes in every working day ([who, and what to promise](../operations/SUPPORT-AND-NIGHT-DUTY.md#hours-for-customers)), and the shop's privacy page says what is kept and where. **Not decided yet, for the owner:** how long conversations are kept. Until then nothing is deleted by itself.

### Sending the answers from the back end

**Built, and switched off.** The area `messages` of the back end can send the answers in place of the shop's server. Staff and customers see the same: the same letter, sender and states, and the button to send again. Only for a shop whose questions [the back end keeps](BACK-END.md#how-what-customers-ask-is-switched), and tested with made-up mail only.

**Switch on,** on the back end's server, all three. The shop's server keeps its own mail settings, because it still sends the notices to staff and the order emails:

| | |
|---|---|
| `MAIL_SENDERS` | One line of JSON, each shop by its key: `{"north":{"name":"North","address":"https://north.example/shop","host":"smtp.example.com","port":465,"from":"orders@example.com","answerTo":"help@example.com"}}`. `name`, `address` (`publicOrigin` with `publicPath`) and `answerTo` (the `email` of its `brand`) are what the shop's record says, the rest what its `orderEmails` says. **They are copies:** change them here too when the shop's change |
| `MAIL_PASSWORDS` | `north=<password>`, a space between two shops. The password of that one address |
| `HELP_LINK_KEY` | For the customer's private link. Print it where the shop runs, and never put `SESSION_SECRET` itself on the back end: `node -e 'console.log(require("node:crypto").createHash("sha256").update("typed\|"+process.env.SESSION_SECRET).digest("hex"))'`. It also opens what a customer's own browser keeps of a half-filled form, and nothing else. It changes when `SESSION_SECRET` does |

The log says `answers_sent_here` with the shops, or why not. Then answer one question of your own and **open the link in the email**: a wrong key can't be noticed otherwise.

**Who sends, in every moment.** Each answer begins as "waiting". The shop's server takes it by marking it as "sending"; the back end by marking it as "handed", and in the same step puts the email in its queue. Both only work on "waiting", so the first wins and the other finds nothing. That is a rule of the database and not of the setting, so it also holds while the setting changes, with two releases side by side, or with a shop's server that fetched its list before the switch. The setting only decides who looks: a shop with a complete sender isn't in the list for the shop's server any more.

**Switch off:** take the shop out of `MAIL_SENDERS`, or empty the settings. Within seconds, what nobody began to send goes back to the shop's server. What was sent, or perhaps sent, stays as it is. **Before going back to a release without this,** switch off first and wait a minute: an older one knows nothing of the queue.

- **A worker that stops in the middle** leaves "nobody knows", as the shop's server does. Nothing is ever sent twice by itself.
- **What is kept:** address and text for seven days after the last try. After that only which answer it was, when it was tried and how it ended. Deleting a request deletes its emails too. The copies of the database keep them for as long as those are kept.
- **In the code:** `backend/src/messages/`, `backend/src/service/answers.ts`. Tests: `backend/tests/messages.test.ts`, which compares the letter with the shop's own, and `TEST_BACKEND=1 TEST_MESSAGES=1` with `dashboard/tests/support.test.ts`.

## Who owns what

Proposed to the other teams on 25 December 2026, and agreed the same day by [Medusa's team](https://github.com/WB-DevWorld/CETECH_Medusa/issues/92) and [ERPNext's team](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/189).

| | |
|---|---|
| Customers' messages and their answers; a request to return, and staff's yes or no | This repository, for each shop |
| Goods that came back, the shelf, the credit note | ERPNext, which has a draft of it |
| Money back | Medusa, by a person. Only a refund: a return recorded there would put the goods on sale before ERPNext has them |
| Helpdesk, an app in ERPNext's image that nobody has set up | ERPNext's, for work inside the company |

In the code, the shop: `src/lib/help.ts` (the form), `src/lib/requests.ts` (the dashboard, the private link, the emails), `src/components/help.tsx`, `src/settings/support.ts` (what the two say to each other), `src/text/help.ts`. The dashboard: `dashboard/src/requests.ts`, `dashboard/src/components/requests.tsx`, `dashboard/src/app/requests/`. Tests: `tests/web/help.test.ts`, `tests/access/designs.test.ts`, `dashboard/tests/requests.test.ts`, and both apps together in `dashboard/tests/support.test.ts`.
