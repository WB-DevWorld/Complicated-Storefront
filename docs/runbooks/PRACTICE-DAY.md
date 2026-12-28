# The practice day

One day, before a shop opens, on which the people who hold [the jobs](../operations/SUPPORT-AND-NIGHT-DUTY.md) do them once on staging, with [the steps for trouble](TROUBLE.md) and nobody telling them what to press. It tries the steps and not the people.

**State on 28 December 2026: planned, no date, nobody named.** One part was rehearsed by a program and not by people: on that day, on one computer with the real image and router, the whole shop was stopped, the alarm's message came, visitors saw "Back in a moment", and payment was closed in 4 seconds and opened in 5. On a server it takes longer: [measured on staging](HOSTING.md#close-payment).

## Before the day

| Needed | From |
|---|---|
| Names for jobs 1 to 7, and all of them free from 09:00 to 15:30 | The owner |
| Everybody signs in to staging's dashboard, Medusa and ERPNext, and to Dokploy for jobs 5 and 6 | The owner has the logins made |
| The alarm runs for staging, on the phones of jobs 5 and 6 | The owner's 15 minutes: [set-up](HOSTING.md#the-alarm) |
| Two orders on staging, paid with Paystack's test card: one to send, one to pay back | A tester |
| The help page and its list are on in a staging shop, with an email address that somebody reads | Whoever runs the dashboard |
| A time when the shared staging server is ours, said and answered on the teams' page for it. Say there that our shop will be stopped on purpose for up to 30 minutes, because the server's own monitoring sends an email when containers stop | Whoever runs the servers |
| **A leader,** who plays the customer, the bank and the rider, breaks things, and keeps the time. The leader holds no job that day | The owner chooses |

Everybody gets two pages and nothing else: the jobs, and the steps for trouble.

## The day

Times are Ghana time. Each part stands by itself, so one that fails doesn't stop the next.

| When | Part | The leader | The people | It has passed when |
|---|---|---|---|---|
| 09:00 | **Start** | Explains: test system, no real money, say out loud when you don't know | Sign in to everything in their row | Nobody lacks a login |
| 09:20 | **1. An order** | Is the customer and the rider | Orders: [the practice order](SENDING-ORDERS.md#the-practice-order) | As that page says |
| 10:20 | **2. A question** | Writes on the help page: "Will this fit …?" Then writes again, less friendly | Customers: finds it, answers, answers again | Both answers reached the leader, within 30 minutes, without an internal note in them |
| 10:45 | **3. A return, and the money back** | Asks to return goods of the second order. "It arrived broken", with a photo | Customers agrees after asking whoever decides. Money pays back. Goods and books makes the credit note | One refund in Medusa, **no return recorded there**, one credit note in ERPNext, equal amounts, and the customer was told |
| 11:30 | **4. "I paid and have no order"** | Calls with an invented reference, and gets impatient | Customers and money follow [the page](TROUBLE.md#paid-and-no-order) | Nobody makes an order by hand or refunds, and nobody asks for a card number or PIN |
| 11:50 | **5. A bank complaint, on paper** | Hands over a printed email from "Paystack", dated Thursday 16:00, for the order of part 1 | Money says until when it must be answered, and collects the proof | The deadline is right: 48 hours, the weekend not counted, so **Monday 16:00**. The proof holds what Paystack asks for |
| 12:15 | Lunch | | | |
| 13:15 | **6. The shop is away** | Stops the shop's service on staging in Dokploy, and says nothing | First called: "I have it", finds it, starts it, looks at the shop, writes what happened | "I have it" within 15 minutes of the alarm. The shop answers within 30. The alarm says "answers again" |
| 14:00 | **7. The first called sleeps** | Told the first called in secret not to react. Stops the service again | Second called takes over | Between 15 and 25 minutes after the alarm the second has written "I have it" |
| 14:40 | **8. Payment must stop** | "Three people paid and have no order." | First called closes payment, in Dokploy. Whoever decides says when it opens | Closed within 5 minutes of the call. `/healthz` says `"payments":"closed"`. Nobody opened it without the yes |
| 14:55 | **9. Another person's data, on paper** | "I see somebody else's address on my order page." | First called and whoever decides say what they would do | Whoever decides was called first. The shop would be taken off, logs kept, a lawyer and the Data Protection Commission named |
| 15:10 | **Looking back** | Reads out where each person stopped | Everybody says one thing that was unclear | Each has a line in the table below, with a name and a day |

**Before going home** the leader checks: the shop runs, payment is as it was before, the two orders are finished, and the teams' page says that the server is free.

### With sellers, before the first one joins

A second half day in a trial shop, with a colleague as the seller:

| Part | It has passed when |
|---|---|
| The seller is invited, checked and approved, and puts one product on sale | Nobody signed in to Medusa for it |
| A customer buys from two sellers. One sends, the other doesn't | The late part is cancelled and paid back. The other goes on |
| **A complaint:** the customer says "broken", the seller says "it wasn't". The judge decides, and the seller asks the platform | Money waited from the complaint on. Both read the reason. The refund went out once, and both sellers' balances are right to the pesewa |
| A payout: one proposes, and the same person tries to approve | Refused. A second person approves |

## Writing it down

The leader writes for each part: what the person looked for, what they pressed, how long, and where they stopped for more than two minutes. After two minutes the leader helps, and the part counts as **not passed**.

| Part | Passed | Minutes | What stopped them | Who repairs it, by when |
|---|---|---|---|---|
| | | | | |

- **Parts 1, 3, 6, 7 and 8 must pass before the shop opens.** One that didn't is repaired in its document or its screen and tried again, with somebody who hasn't seen it if possible.
- The filled table goes in the owner's private folder, because it has names in it. What everybody can learn from it goes in [lessons learned](../../LESSONS_LEARNED.md), and the page that was wrong is corrected the same week.
- **Again** two weeks after the opening (parts 6 to 8), then every three months, and whenever a new person takes job 5 or 6.
