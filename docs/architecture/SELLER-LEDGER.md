# What each seller, store and the platform earned

When several businesses sell in one store, one payment belongs to several people. The area `ledger` of [the back end](BACK-END.md) works out who gets what, keeps every movement for ever, prepares payouts, and compares itself each night with Paystack.

**State, 28 December 2026: built and tested on one computer with made-up sellers and a pretend Paystack. On no server. [The parts of an order](ORDER-PARTS.md) tell it what was paid, and one test takes an order all the way from the payment to a seller's payout with both (`backend/tests/payment-to-payout.test.ts`). It refuses real payments and sends no money.** Never tried with an account at Paystack, not even a test one.

## Who does what

| Fact | Kept by |
|---|---|
| Which order parts there are, what was delivered, returned or disputed | [`parts`](ORDER-PARTS.md). It tells the ledger by five events and is never asked back |
| Commission, and after how many days a seller is paid | `registry`: the terms of the seller place. `parts` hands them over with the payment |
| Whether a seller is suspended | `registry`, asked at every payout |
| What a store owes for each month of its plan, and whether it is settled | [`plans`](PLANS.md). It tells the ledger by two events |
| What belongs to whom, payouts, corrections, differences from Paystack | `ledger` |
| The books of a company | ERPNext. The ledger isn't bookkeeping and writes no invoice |

## From a payment to a payout

1. **Before the payment** `parts` calls `Ledger.divide` with every part: goods after the seller's discounts, delivery and tax, each in whole minor units. The answer says what Paystack should give to whom. `parts` keeps it.
2. **When the order is paid** it says `orderPaid` with that answer unchanged. It names the order's own number too, which the statement shows, because the customer and the seller know the order by it. So later changes of terms or rules never touch an order that is paid.
3. **Afterwards** it says `partRefunded`, `partDelivered`, `partClosed` (the time for returns is over) and `partHeld` (a return, a refund or a dispute is open, or no longer). Each may come twice, and each may come before the payment: it then waits.
4. **A payout** is everything of one seller that is free at that moment. One person proposes it, another approves it. Nobody approves or marks as paid what goes to a business they work for, nor decides a correction about it. Then a person pays it outside this program and writes down the bank's reference.

An example: goods 100.00, delivery 20.00, tax 5.00, commission 10%, the platform's fee 2%. The seller gets 115.00, the store 7.50, the platform 2.50. When the customer sends half the goods back, the seller gives back 45.00, the store 4.00 and the platform 1.00.

**Commission** counts on goods, on delivery only when the terms say so, and never on tax. It is worked out once for each part and rounded once, half up. After a refund it is worked out again for what remains, and the difference goes back. A store's own goods have no commission.

**The platform's fee**, by the store's plan, counts on the whole payment, with delivery and tax. For a store with one seller Medusa works it out by itself, and both have to come to the same number. No percentage is chosen yet.

**A store's plan.** What a store owes for a month stands on an account of its own, `plan`. It is never kept back from sales: whether that may be done is a question for the owner and a lawyer, and it could be asked for twice. Only `plans` ends it, as paid (the money came in outside a sale) or let go. Its charges are switched off.

## Rules that can change without new code

Paystack and a lawyer haven't answered yet who bears a refund, and whether a seller's share may wait. So these are settings of each store (`ledger.rules`). Only the platform's staff change them, on a page of their own, and old ones stay on record.

| Setting | Choices, the usual one first | Meaning |
|---|---|---|
| `way` | `divided`, `later` | Paystack gives each seller their share at once, or it stays in the main account until a payout |
| `freeWhen` | `closed`, `delivered`, `paid` | From when a payout may take the money, plus the days in the terms |
| `feeBearer` | `store`, `sellers`, `platform` | Who bears Paystack's fee |
| `feeAtMost` | 200 | The most that Paystack's fee can be, in hundredths of a percent of the payment. Read below |
| `recover` | yes, no | Whether old debt is kept back from the next share. A lawyer has to say whether it may be |
| `refundFrom` | `main`, `accounts` | From where Paystack takes a refund. A fact about Paystack, so it counts at once for old orders too |
| `commissionBack` | yes, no | Whether commission goes back with a refund |
| `leastPayout` | 1 | The smallest payout, in minor units |

**Room for the fee.** Paystack's documentation says that it refuses a payment when the receiver who bears the fee gets less than the fee. So the store is named only when its share is at least `feeAtMost`. Otherwise the main account pays the fee and keeps that much, first of the store's share and then of the sellers'. What is kept stays theirs, in their balance. Paystack doesn't give its fee back on a refund.

**Debt.** When a refund comes after the seller had their share, they owe it. The next payments keep it back, never more than the share. A seller who sells nothing more keeps owing: somebody has to ask them for it.

## How it stays right

- **Every entry adds up.** What is in the main account (`main`) or was paid outside Paystack (`cash`) equals what belongs to sellers, stores and the platform. Postgres refuses an entry that doesn't.
- **Nothing is changed or deleted.** Postgres refuses that too, even to the tables' own login. A mistake is answered by a correction, with a reason and a second person's yes.
- **Nothing counts twice.** Each entry names its cause, and a cause exists once. The same order or refund with other figures is a fault that a person sees.
- **A seller sees only their own rows.** The store's owner sees all sellers of the store, but not the platform's. [Row rules](BACK-END.md#businesses-stores-and-seller-places) in Postgres do this, and the tests attack them. Rows stay with the businesses they were booked for, also when a store is sold.
- **Test and real money never mix.** Every row says which it is.

## The comparison with Paystack

Each night after 02:00 UTC it reads the payments and refunds of the last 7 days, and whatever differed before. It only reads.

| Difference | Meaning |
|---|---|
| `missing_here` | Paystack has a payment of ours that isn't booked. One that is less than an hour old isn't counted yet |
| `missing_there` | We booked a payment that Paystack doesn't know, or that didn't succeed |
| `amount`, `share`, `fee`, `refund` | The two figures differ. For a share it names the receiving account |

It changes nothing to make both agree. A difference stays on the list until a later night finds it gone. A person can write beside it why it is there. It adds two things that only Paystack knows: its fee, and what a store with one seller was really given, because such a store sells without asking the back end first.

Payments are ours when the reference begins with `core-` or `metadata.source` is in `LEDGER_SOURCES`. All others are only counted.

## Asking it

For the dashboard's server, which names the person in `x-person` ([who may do what](BACK-END.md#who-may-do-what)). The ledger asks the registry whether this person may. Every question names a `store` or a `place`. Shapes: `backend/src/ledger/ledger.controller.ts`.

| Address | Answers | Right |
|---|---|---|
| `POST /ledger/balances`, `/payouts`, with `at: {store}` or `at: {place}` | What belongs to each seller and is free, with their names and what this person may do; payouts | `money.see` there. A seller sees only their own, and not who decided |
| `POST /ledger/statement`, with `at: {place}`, or `at: {store, place}` for the store's people | Every movement of one seller | `money.see` there |
| `POST /ledger/payouts/propose` | | `payouts.propose` in the store |
| `POST /ledger/payouts/approve`, `/paid`, `/stop` | | `payouts.approve` in the store |
| `POST /ledger/corrections` | Corrections | `money.see` in the store |
| `POST /ledger/corrections/ask`, `/decide` | | `ledger.correct` in the store |
| `POST /ledger/rules` | A store's rules, and whether this person may change them | `money.see` in the store |
| `POST /ledger/rules/set`, with the rules looked at as `was` | Refuses when somebody else changed them meanwhile | The platform's own staff, with `ledger.rules` |
| `POST /ledger/compared`, `/explain` | The last comparisons and open differences | The platform's own staff, with `money.see` to look and `ledger.correct` to explain |

## The pages

They are part of [the pages for the people of a business](BACK-END.md#who-may-do-what), not of the dashboard itself, because most who come are no staff there. The back end decides everything; the dashboard's server only says who asks (`dashboard/src/money.ts`).

| Page | For whom | What it does |
|---|---|---|
| `/business/<store>/money` | The store's people | What waits for somebody comes first: payouts to approve or to pay, and corrections. Then each seller's money, the store's own, and what is finished. `?seller=<place>` shows one seller, prepares a payout and asks for a correction |
| `/business/<place>/money` | Those who sell there | Their balance, payouts and every movement. Nothing to press |
| `/business/<store>/money/rules` | The store's people read, the platform's staff change | [The rules](#rules-that-can-change-without-new-code) in words. What is saved counts for payments from then on |
| `/business/compared` | The platform's staff | Where our books and Paystack differ, with a place to write down why |

The page never sends money. After the approval it says whom to pay how much, and a person writes down the bank's reference. Each page says so when only test payments are counted.

## Switching it on

The pages need `registry` and `ledger` in the dashboard's `BACKEND_PARTS`. Without `ledger` they are 404 and no link shows.


Settings are in `backend/.env.example`: `PAYSTACK_SECRET_KEY`, `LEDGER_SOURCES`, `LEDGER_COMPARE`. A live key is ignored unless `LEDGER_LIVE=yes`, which waits for the owner.

## Open

- **UNKNOWN: who bears the refund of a divided payment, and may a share wait?** Paystack's public pages didn't say on 28 December 2026. Its support has to be asked, and a lawyer whether we may hold others' money. Until then only test keys.
- **UNKNOWN: does a payment with several receivers follow the same rule for a small share as one with a single receiver?** Only that one is documented. Try both with a test account.
- **Not built: paying out what a store itself has left.** Payouts are for sellers. With `later`, or without a receiving account, the store's money waits in the main account and its balance says how much.
- **UNKNOWN: tax on commission.** The ledger books none.
- **Not built:** sending transfers, and comparing Paystack's settlements to the banks.
