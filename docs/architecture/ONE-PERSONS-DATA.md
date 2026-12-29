# One person's data

Somebody asks "What do you keep of me?" or "Delete my data". The dashboard's page "One person's data" finds it in our own parts of the platform, gives a copy, and erases what can go. **Built, tested on one computer with made-up people, and off everywhere.** On no server.

It reaches the dashboard and the back end only. Medusa, ERPNext, AccessLobby and the others are [done by hand](#what-stays-to-do-by-hand). What the law asks of us [a lawyer has to say](#what-a-lawyer-has-to-confirm) before it is used for a real person.

## Doing it

Only the platform's owner sees the page (`OWNER_PERSON_ID`): it looks through every shop at once.

1. **Make sure who asks.** Let them write from the email address it is about, or call the number. Somebody else could ask for their data, or have it erased.
2. **Type what you know:** an email address, a phone number, or for somebody who works or sells here their number at AccessLobby. Choose one shop or all.
3. **Read what is kept.** Each thing stands under "Can go now", "Can go later" with what has to happen first, or "Stays for the books" with the reason.
4. **"Download a copy for them"** makes a file in your browser. Read it before you send it, because a note can name somebody else.
5. **"Erase what can go now"** asks once more, and can't be undone.
6. **Do the list by hand,** and look again for what can go later.
7. **Keep a private list** of whom you erased and when, outside this platform. You need it after [a copy of the database](../operations/OPERATIONS.md) is brought back.

An email address and a phone number are compared whole. A number in Ghana is found with 0 and with 233. Somebody who used two addresses is looked for twice.

## What goes and what stays

| Where | Goes | Goes later | Stays |
|---|---|---|---|
| Questions, returns, wishes (`service`, or the dashboard's own list) | With all messages | A return that is agreed and not finished | How many asked for a product, without a person |
| Requests for a trade account (`service`) | Once ERPNext has it, or it was stopped | While it is on its way there | |
| Emails (`messages`) | Address, subject and words | While one waits to be sent: hours, for emails to a seller up to three days | A line that it was sent, without them |
| Referral partners (`partners`, or the dashboard's own list) | Who never earned anything | | Once something was decided about their earnings |
| Orders of several sellers (`parts`) | Words about a return, the seller's answer, how a parcel travelled | Until the order is closed and no dispute is open | Goods and amounts. They name nobody |
| Selling in a store (`sellers`) | An application that is open, refused or withdrawn | One that waits for the store's decision | An approved seller |
| Where emails to staff go (`sellers`) | The address | | |
| Ratings of sellers (`sellers`) | Stars, words and the answer | | |
| Pictures in disputes (`sellers`) | The customer's own, once it is over. All go 90 days after its end anyway | While it isn't | The seller's pictures, until those 90 days are over |
| Disputes (`sellers`) | The customer's own words, once it is over | While it isn't | What was asked, offered and decided, and what the seller and staff wrote |
| Opening stores for a business (`opening`) | | Once they are off the brand's list of who opens its shops | |
| [Asking to join](ASKING-TO-JOIN.md) (`joining`) | Always. By itself after 90 days, or 30 days after the answer | | |
| Working for a business, a store or the platform (`registry`, the dashboard's staff) | Invitations they wrote, once closed | Their access: whoever decides about the people there takes it away first | Their name in the history of what they did |

Nothing of a payment, a payout or an amount is ever changed.

## What it can't find

- **A name inside somebody else's words:** a note, an answer, the note of an invitation, the reason of a dispute.
- **A review of a product.** It holds the name the person chose and no email. Signed in, they delete it themselves; otherwise look for the name in the list Reviews.
- **A seller's words about goods,** the names on [receiving accounts](RECEIVING-ACCOUNTS.md), and who brought an offer's facts (`catalogue`). They belong to a business. See the lawyer's list.
- **The queue of jobs** can hold a tracking number for up to 30 days, and then clears itself.

## What stays to do by hand

| Where | What to do |
|---|---|
| Medusa | The customer's record and their orders, with name, phone and address. The page names the orders with their email. Orders usually stay for the books |
| ERPNext | The customer or lead, invoices, and the copy of a trade request |
| AccessLobby | Their account. They delete it themselves, or its team does |
| Paystack, the delivery company | Each keeps its own and has its own rules. Tell the person whom to ask |
| Mailboxes, the mail service | Emails the shop got and sent, and the service's log |
| The newsletter | Take the address off in the list's own software |
| The older shop on WooCommerce | Its own tools for personal data, by whoever looks after it |
| Copies of the databases | They hold everything until they expire. After bringing one back, erase again everybody on your private list |

The other teams haven't agreed to these steps yet. They are asked after the opening of the end of December 2026.

## What a lawyer has to confirm

Until then the choices on the right are only careful guesses. **UNKNOWN**, all of them.

| Question | Built as |
|---|---|
| How long orders, invoices, payouts and what a partner earned must stay, and with which personal details | They stay |
| May an approved seller's phone, address and contact person go some time after their place is closed? When? | They stay |
| Are the name, legal name and place of somebody who trades alone personal data that they can have erased? Also on receiving accounts and beside offers | Listed or named above, never erased |
| What a seller or staff wrote about a customer in a dispute: must it be given to the customer, or erased? | Given, not erased |
| How long disputes, questions and requests may stay when nobody asks | No limit is set, except where [the table](../security/SECURITY-AND-PRIVACY.md#personal-data) names one |
| Names of staff in the history of what they did | They stay |
| Who has to answer the person: the store, or the platform? Within how many days? | The platform's owner |
| How sure must we be of who asks? | A message from the address itself, or a call |
| Ghana's Data Protection Act, and the laws of the countries customers live in | Nothing is claimed about them |

## How it is built

- Each area of [the back end](BACK-END.md) that keeps people has one file `privacy.ts` that finds and erases its own. `backend/src/platform/somebody.ts` is what they agree on, and `backend/src/privacy/` asks them one after the other. The dashboard's own lists are one more, in `dashboard/src/privacy.ts`.
- **A new table with a person in it** needs a line in that area's `privacy.ts`, in `backend/tests/privacy.test.ts` and in the table above.
- **Nobody erases what they didn't see.** Each area gives a print of what it showed. Whatever changed since then stops that area, and the page says so.
- Each area is whole or untouched, and pressing again goes on where it stopped.
- **No half answers.** Medusa is asked which orders have this email, compared whole, and nothing of it is kept. While Medusa or the back end is away there is no answer at all.
- Lists that [moved to the back end](BACK-END.md) are emptied in the dashboard and not deleted, because the move is known by their count and times.
- What was typed goes by POST, so it stands in no address and no log. The history says that one person's data was looked up or erased, and never whose.

## Switching it on

`BACKEND_PARTS` of the dashboard names `privacy`, and the back end has the same `OWNER_PERSON_ID`, `MEDUSA_URL` and `MEDUSA_ADMIN_KEY`. First: the lawyer's answers, the other teams' yes to the steps by hand, and one try on staging with a made-up customer. Not tried so far: a real Medusa.
