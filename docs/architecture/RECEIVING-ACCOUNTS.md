# Receiving accounts: where a business's money goes

Each store and each seller has an account that its sales are paid into. It is a setting that the business changes itself, and not code. The area `receiving` in `backend/` keeps it. Code: `backend/src/receiving/`, `backend/migrations/receiving/`.

**State, 28 December 2026: built, and on no server.** VERIFIED by `backend/tests/receiving.test.ts` with a pretend Paystack, written from Paystack's documentation. **Never tried with Paystack itself, not even with a test key.** No payment uses it yet.

## How it works

1. A person chooses the bank or mobile money network from Paystack's list and types the number.
2. The bank says **whose account it is**. The person compares the name and says yes. When the bank gives another name by then, nothing is made.
3. We ask Paystack for a sub-account (`ACCT_…`) and keep its code, its number in Paystack's lists, the bank's name, the last four digits and the name.
4. The person chooses for each seller place which account counts. A store's own account is that of its own place.

Whoever pays something out asks `ReceivingAccounts.accountFor(place, moment)`. It answers with the account, or with why there is none: `none`, `look` or `stopped`. **Without an account nobody can pay there. Never guess another one.**

## The rules that keep money safe

| Rule | Where |
|---|---|
| **Only a person with `account.change` at the place changes anything there**, and one with `account.see` looks. The back end asks [the registry](BACK-END.md#who-may-do-what) itself, and writes that person's number down. An account belongs to the whole business, so whoever may choose at one of its stores sees all its accounts, by bank and last digits | `receiving.controller.ts` |
| The whole number goes to Paystack once. It is in no table, no log and no address of a page | The controller takes it in the body only; the test searches the tables and the log |
| **Adding or choosing an account needs a fresh password or passkey,** at most 15 minutes old. So somebody at another person's open browser can't do it. The page sends people to AccessLobby and back. Looking and taking back a change never need it | `freshly` in `backend/src/platform/who.ts` |
| **A changed account counts after three days** (`RECEIVING_WAIT_DAYS`, never less than one). Until then the business and the platform can take it back. So a thief who gets into somebody's sign-in is seen before money moves. The first account of a place counts at once | `choose`, `takeBack` |
| **Every owner of the shop gets an email** when a change is asked for. It is kept in the same step as the change. It needs a sender `platform` in `MAIL_SENDERS`; without one the log says `account_change_not_told` | `tellOwners` |
| **A seller in somebody else's store gets that email too,** at the address of their application, in English or French. When that address is changed, the old one hears of it, so nobody can turn the warning away first. The sender is `platform`, or else the store's; without both the log says `seller_not_told` | `alarm` in `backend/src/sellers/notices.ts` |
| One change at a time. Nobody can hide a waiting one behind another | `choose` |
| A name that isn't the business's makes the account wait for the platform's look. Words such as "Ltd" count for nothing, and first names may come last | `names.ts` |
| The platform can stop an account at once | `setStatus` |
| Ten numbers an hour for each business. Otherwise anybody could find out names by trying numbers | `look`, `add` |
| **A real key is refused** unless `RECEIVING_LIVE=yes` stands beside it. An account made with a test key says `test` | `paystack.ts` |
| Every step has a line in `receiving.history` with who did it. Those lines can't be changed | The database's rights |

`receiving.change_asked` is said when a change begins to wait, and `receiving.account_changed` when another account counts, or none does.

**Our own companies** keep their money in the platform's own Paystack account. The platform allows that for a business with `addMain`; the code of such an account is `main`, and a payment is then not divided.

## The pages

| Whose money | Where | On when `BACKEND_PARTS` names |
|---|---|---|
| A store's own | [Money and plan](OPENING-A-STORE.md), for the shop's owner | `opening` |
| A seller's in somebody else's store | `/business/<place>/account`, for whoever has `account.see` or `account.change` there | `registry` and `receiving` |

After the approval the seller's page at `/selling` names this as the next step. **Until the seller has an account that can be used, nobody can pay for their goods,** and no basket that holds them can be paid. Their account has to be in the money that Paystack pays out in the country of the store's own business, wherever the seller lives.

An account under another name waits for the platform's owner. They find it on the page Plans, under "Waits for you", and allow or stop it on the seller's page.

**VERIFIED** in a browser by `dashboard/tests/accounts.test.ts`, with a pretend Paystack and made-up numbers only.

## Before it is switched on

- Try it with a real Paystack **test** key: the list of banks for Ghana, the name of a mobile money number, and a share of 0 percent for the main account. All three come from the documentation only.
- A mailbox for the sender `platform`. Until the owner makes one, a change is only seen on the page and in the history.
- Dividing real payments waits for the open questions about refunds and the law.
