# Who helps, and who is called at night

The jobs that must have a person before a shop opens: who answers customers, who pays back, who is woken. What each of them does when something goes wrong is in [when there is trouble](../runbooks/TROUBLE.md), and the day on which they try it is in [the practice day](../runbooks/PRACTICE-DAY.md).

**State on 28 December 2026: RECOMMENDED. Nobody is named, and the owner has confirmed none of it.** The names, phone numbers and hours go in the owner's private list, never here: this page is public.

## The jobs

One person can hold several. Each job has a first person and a deputy, and both can sign in to everything in the third column **before** the opening.

| Job | Does | Signs in to | When |
|---|---|---|---|
| **1. Orders** | Checks the payment, packs, sends, marks as sent and delivered: [sending an order](../runbooks/SENDING-ORDERS.md) | ERPNext, Medusa, the dashboard | Delivery days, Monday to Saturday |
| **2. Customers** | Answers questions and requests to return, by the list in the dashboard, the shop's mailbox, WhatsApp and phone | The dashboard, the mailbox, the shop's phone | Every working day, morning and afternoon |
| **3. Money** | Pays back in Medusa. Answers [complaints from a bank](../runbooks/TROUBLE.md#a-bank-complaint). Looks for payments without an order | Medusa, Paystack | Every working day, and on public holidays from Monday to Thursday, because a bank's complaint doesn't wait for them |
| **4. Goods and books** | Checks goods that come back, puts them in stock, makes the credit note | ERPNext | Working days |
| **5. First called** | Has the phone that rings. Finds out what is wrong, stops the harm, calls whoever can repair it | The alarm on the phone, Dokploy, GitHub, Cloudflare, the shop's log | Day and night, a week at a time |
| **6. Second called** | The same, when the first doesn't answer in 15 minutes | The same | The same week |
| **7. Decides** | Says yes to what only the owner may decide: opening payment again, taking a shop off for long, telling customers or an authority about lost data, money beyond the limit | A phone | Can be reached day and night in the first two weeks, then by day |

Only for a shop with [other sellers in it](../architecture/STORES-AND-SELLERS.md), so not for the CETECH shop's opening:

| Job | Does | When |
|---|---|---|
| **8. Sellers** | Checks and approves new sellers, answers them, suspends one that harms customers | Working days |
| **9. Judges** | Decides a complaint that a customer and a seller can't settle. Not somebody who works for that seller | Working days. A seller has 3 days to answer first |
| **10. Payouts, two people** | One proposes a payout and another approves it. [The program asks for two](../architecture/SELLER-LEDGER.md) | On payout days |

**The smallest team is three people.** One for orders with goods and books, one for customers with money, and one who can work with servers. The first and the second called must be two people, and a deputy never has the same free day as the first.

**An AI agent is no person on duty.** It can help to find and repair a fault once somebody asks it. Nobody should count on it to notice one or to be awake.

## What each team answers for

| Fault in | Called | Named person there |
|---|---|---|
| The shop, the dashboard, `/intl` | First called | Not yet |
| Baskets, orders, payments: Medusa | Medusa's team. Its alerts reach the owner | Not yet |
| Prices, stock, invoices: ERPNext, PIM, Bridge | ERPNext's team | Not yet |
| Riders and stations | Orders by day. At night nobody: no parcel moves then | Not needed |
| Sign-in: AccessLobby | AccessLobby's team | Not yet |
| Card and Mobile Money payments: Paystack | Its support, and [its status page](https://status.paystack.com), which can send an email when something breaks | |

"Not yet" means that at night the first called can only stop the harm and wait for the morning. That is enough for most faults: [close payment](../runbooks/HOSTING.md#close-payment) needs nobody else.

## What may wake somebody

| Wakes, at any hour | Waits until 08:00 | Waits for a working day |
|---|---|---|
| Customers can't open the shop | One picture, page or design is wrong | A question, a return, a wish |
| Customers can't pay, or pay and get no order, **more than once** | One customer paid and has no order: answer the customer, the order can be made by day | A refund |
| Prices are plainly wrong | The dashboard is away: shops go on without it | A late parcel |
| Somebody sees another person's data, or a key is known to others | Emails don't go out | A complaint from a bank, **but see its 48 hours** |

Ghana's clock is UTC all year, so the times in the log and in the alarm are local time.

## A week on duty

1. **Handing over, Monday 09:00, ten minutes.** What happened, what is still open, what changes this week. Then the new person opens Dokploy, GitHub and Cloudflare once: a password that stopped working is found now and not at night.
2. **Every day after 07:00** the alarm sends a quiet "all is well". If it hasn't come by 08:00, [the alarm itself is broken](../runbooks/TROUBLE.md#the-alarm-is-silent).
3. **When it rings:** write **"I have it"** in the duty group within 15 minutes, then open [when there is trouble](../runbooks/TROUBLE.md). The alarm can't see who has answered. It rings on every phone at once, again after 15 minutes and then every hour, whether somebody works on it or not.
4. **No "I have it" after 15 minutes:** the second called calls the first once, then takes over and writes it.
5. **After a night with work** somebody else takes the next morning.
6. **Nobody has duty two weeks in a row** unless there are only two people, and nobody has it on a day off that they asked for.

The duty group is one chat with jobs 5, 6 and 7 in it, such as on WhatsApp. No customer's name, order, password or key goes into it: write the order's number only.

## Hours for customers

The owner chooses them. What to know first:

- **"We answer within … hours" is a promise** that the shop shows, and it counts nights and Sundays. With nobody on Sunday, a question on Saturday at 18:00 is answered on Monday at 09:00, which is 39 hours. So promise **48**, or have somebody look on Sunday and promise 24.
- Start with one channel fewer than you think you can manage. A WhatsApp number that nobody reads is worse than none.
- The help page, the list and requests to return [are off](../architecture/CUSTOMER-SUPPORT.md#switching-it-on) until somebody holds job 2.
- In the first two weeks look three times a day, Sunday too.

## What the owner decides

| Question | Our proposal |
|---|---|
| Who holds jobs 1 to 7, and who is the deputy | |
| How soon customers get an answer, and on which days | 48 hours; Monday to Saturday |
| Up to which amount may job 3 pay back alone | An amount. Above it, job 7 says yes |
| May the first called close payment, go back to the last release and take the shop off `/intl` at night without asking | **Yes, given once, in writing.** Then keep the link to that message in the private list. "Release to production" asks for a link to the owner's yes also when it goes back, and "Switch the shop's path" also for `off`. Without a link at hand, somebody has to wake the owner to undo a bad release |
| Is night duty paid | The owner's choice. Say it before the first week |

## Ready to open

- [ ] Each of jobs 1 to 7 has a first person and a deputy, and both know it.
- [ ] Each of them has signed in to everything in their row, with their own login.
- [ ] The alarm rings on the phones of jobs 5 and 6, also when the phone is on "Do not disturb": [set-up](../runbooks/HOSTING.md#the-alarm).
- [ ] Paystack's emails about complaints reach jobs 3 and 2, not only the owner. Somebody subscribed to its status page.
- [ ] Medusa's, ERPNext's and AccessLobby's teams have each given a name and a number, or have said that nobody answers at night.
- [ ] The standing yes for the night is written down, and its link is in the private list.
- [ ] [The practice day](../runbooks/PRACTICE-DAY.md) has passed.

When somebody leaves: take away their logins the same day, take their phone out of the alarm's topic by [choosing a new one](../runbooks/HOSTING.md#the-alarm), and replace every key they knew.
