# Disputes with sellers, and ratings of them

What happens when a customer and a seller don't agree about a part of an order, and what buyers may say about a seller. Code: `backend/src/sellers/disputes.service.ts` and `ratings.service.ts`, the shop's `src/lib/sellers.ts`, and `dashboard/src/components/seller-disputes.tsx`.

**State, 28 December 2026: built, switched off, on no server.** **VERIFIED** on one computer: `backend/tests/disputes.test.ts` with a pretend Medusa, `dashboard/tests/disputes.test.ts` in a browser, and the shop's pages in `tests/web/account.test.ts` with a pretend dashboard. Never tried with all of them and a real Medusa together. The emails were tried up to the queue, never with a real mail service.

Only for goods of other businesses in a [marketplace](SELLERS.md). What the store sells itself goes through its own questions and returns.

## A dispute

| State | Means | How it goes on |
|---|---|---|
| `answering` | The customer opened it. The seller has 3 days from [the email](#emails) | The seller writes or offers money. After the days it is judged without an answer: silence doesn't lose by itself |
| `judging` | It waits for a decision | Staff decide. Or both agree meanwhile |
| `decided` | The store decided, and nothing is paid yet | It is carried out 3 days after both were emailed, or at once when both are content. Until then either can ask the platform |
| `appealed` | The platform was asked | Only the platform decides |
| `over` | Withdrawn, agreed or judged | For good. While the days last, a new one can be opened |

- **Opened** from the payment until 14 days after delivery, one at a time for each part. Goods that weren't sent yet can only be late. A closed part can't be disputed, so days longer than the store's days for returns have no effect.
- **The part's money waits** from the first word to the end: no payout takes it. `parts` holds it, in the same database transaction. Where Paystack divides each payment, [the seller has it already](SELLERS.md#when-a-seller-is-paid).
- **An agreement ends it at once:** the customer accepts the seller's offer, or the seller pays back all that was asked. Reading and answering needs the right `seller.disputes`, and offering or paying `orders.refund` too ([who may do what](BACK-END.md#who-may-do-what)).
- **The platform's word is final.** It can also decide in place of the store. In a store where `judged_by` is the platform, staff can only read and write.
- **Judging needs a right of its own,** `sellers.judge`. It opens the lists of disputes and ratings, and nothing about a seller's papers or terms. Whoever has only `sellers.manage` sees neither list. Store owners and administrators have both. *Two rights, so that whoever brings sellers in needn't also decide against them.*
- **Nobody judges their own seller**, or one they work for. [What that covers](SELLERS.md#who-decides).
- **Money goes back through `parts`,** from the goods first and then from the delivery, never more than is left. If another refund is still on its way, ending the dispute is refused and can be tried again. A decision that time carries out is tried again every 15 minutes, and `dispute_not_carried_out` stands in the log.

The three numbers of days are settings of the store, under Sellers, Terms and settings. *They are the builders' choice, like the owner's possible answer on who judges.*

## Pictures

Code: `backend/src/sellers/pictures.service.ts`. The customer and the seller can add pictures until the dispute is over. A picture can show a home, a face or an address label, so these rules hold:

- **Who sees them:** the customer on their own order, the seller's people with the right `seller.disputes`, staff with `sellers.judge`, and the platform. Each picture is asked for one at a time, with the same check as the dispute, and no cache in between may keep it. The offline app doesn't either.
- **What is kept:** the dashboard draws each one again as WebP, at most 1600 dots long. The place and the phone that a camera writes into a photo go with that. The name of the file isn't kept.
- **How many:** six at a time for each side, 3 MB each from a customer (the browser makes a larger one smaller first) and 15 MB from a seller. Twenty in all, with those taken away again.
- **How long:** until 90 days after the end of the dispute. A round deletes them each hour. *The builders' choice: long enough for a question about the decision, and the owner can change it.* Backups hold them until the backup itself is deleted.
- **Taking one away:** each side its own, until somebody has decided. Staff who judge can delete any at any time, for example one with a card number, but not where they work for that seller themselves. What was said still shows that a picture was there.
- **When a person asks for their data or its erasure:** [one person's data](ONE-PERSONS-DATA.md) counts their pictures and erases them once the dispute is over. For the copy, staff save them from the dispute's page.

They stand in the back end's database, not beside the shop's own pictures. *One place to delete from, and no address that anybody could guess.*

## Emails

Code: `backend/src/sellers/letters.ts`. The area `messages` sends them, each once.

- **Who gets one:** the seller about a new dispute and when it is withdrawn, the customer about an offer, both about a decision and its end, and each about what the other side or staff wrote. Many remarks within an hour make one email.
- **What is in it:** the order, the step, an amount and a link. Never what somebody wrote, and never how to reach the other side. Customers read English or French, as they used the shop. Sellers read the language they chose under Your details, or that of their country.
- **Nobody's days run without a word to them.** The seller's 3 days begin when the mail service has taken the email, and the days to ask the platform when both emails were taken. Until then the date is empty, and the pages say so.
- **When an email doesn't go out,** the days don't begin. The dispute's page in the dashboard shows each email and what became of it. Staff can send it again, or say that they have told the person in another way, and then the days begin. An email that bounces later isn't seen.
- **The customer's address isn't kept.** A round asks Medusa for it each minute, through `parts`, just before the email goes into the queue. While Medusa is away it tries again, and `dispute_letter_waits` stands in the log.
- **A reminder** goes to a seller who hasn't answered, once, when a day is left. Where the store gives only one day, when half of it is left. It names the day and the hour.
- **What it needs:** a sender for the store in `MAIL_SENDERS` ([how](CUSTOMER-SUPPORT.md)) and `DASHBOARD_ORIGIN` on the back end. **Without both, a store takes no disputes,** except in a trial, where people know each other and the days begin at once. Sending to real customers needs the owner's yes.

### Emails to staff

Code: `backend/src/sellers/waiting.ts`. One address for a store's staff and one for the platform's, both empty at first, and while they are empty nobody is told. Staff choose theirs under Sellers, Terms and settings, and the platform's owner both. That is refused without a sender in `MAIL_SENDERS` and `DASHBOARD_ORIGIN`. The platform's emails go out under the sender `platform`, or else the store's.

- **When:** a round looks every 15 minutes. Something waits: an email goes out, and then none for a day. While something still waits the next day, another one does.
- **In it:** how many disputes wait for a decision, how many stand still because an email about them hasn't gone out for a day, how many businesses wait to be checked, and how many texts wait to be read. A link, and nobody's name.
- **To whom:** each side hears only what it can decide. The platform hears of disputes that were appealed, and of what only it judges or checks.
- **Why an address, and not each person:** the back end keeps no list of the dashboard's staff. An address that several people read also works when one of them is away.

## A rating

- **Only a real buyer,** once for each part, after everything has arrived and for 90 days. Not when all of it was paid back. They can change or delete it.
- **The stars always count.** Staff can't take them away.
- **Words are read by staff before anybody else,** the seller included. They can be refused only for one of six reasons, and few stars is none of them. The seller's answer is read in the same way. A changed text waits again, and the answer to the old one goes.
- **For other areas:** `Ratings.of` gives count and sum of stars for places, and the event `ratingChanged` names a place. The shop shows ratings only on the customer's own order so far. `POST /sellers/customer/ratings` is ready for a page of the seller.

## Who the customer is

1. The shop reads the order with the customer's own rights in Medusa. An order of somebody else is never found.
2. It sends the order's email to the dashboard, at `POST /sellers` with `SETTINGS_KEY`, and that passes it to the back end.
3. The back end compares it with the order in Medusa, each time. **No row holds the customer's email or name.** What they write is kept, so the form asks them to leave addresses and numbers out.

A seller and a customer read which side decided, and never which person of the staff. A customer who ordered as a guest has to take the order into an account first.

## Still missing

- Pictures from customers who ordered as guests, who see no dispute before they take the order into an account.
- How long a dispute's words are kept. Nothing deletes them yet.
- The emails in a real mailbox.
