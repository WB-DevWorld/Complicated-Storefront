# How a business opens a store without us

An approved business chooses a name and a plan and adds an account. The back end makes everything the store needs in Medusa. Nobody of the platform has to do anything. The area `opening` in `backend/` leads it. Code: `backend/src/opening/`, `backend/migrations/opening/`.

**State, 28 December 2026: the back end's half is built, and is on no server.** VERIFIED by `backend/tests/opening.test.ts`, with a pretend Medusa and with a real 2.24.3 on one computer; Paystack was a pretend one both times. The dashboard has no pages for it yet.

## The way

| Step | What happens | Where |
|---|---|---|
| 1. Begin | The store, its own seller place and its plan are kept together or not at all | `POST /opening/begin` |
| 2. Made in Medusa, within seconds | A sales channel, then a publishable key that opens only this channel, and a stock place | [The engine](BACK-END.md#how-something-is-made-in-medusa) |
| 3. Account | The business says [where its money goes](RECEIVING-ACCOUNTS.md) | `POST /receiving/…` |
| 4. Open | Only when all of it is there | `POST /opening/open` |

`POST /opening/state` says how far a store is: what is made, and in `missing` why nobody can pay: `plan`, `account`, `look`, `stopped` or `currency`. `connection` gives the dashboard's server the key and the channel.

## Rules

- **Only an active business opens a store**, and at most five by itself (`OPENING_STORES`). The platform can make more for it in the registry.
- **A short name** has 2 to 40 small letters, digits and single lines, because it becomes part of an address. Names such as `admin` and `pay` are the platform's.
- **Asking twice makes nothing twice.** The same short name of the same business gives the store that is there.
- **Nobody can pay in a store that isn't open.** Whenever the account, the plan, or the right to sell changes, the back end tells Medusa's sales channel who is paid and what the platform takes. When one of them is missing, it takes the account away. So a suspended business stops selling without anybody touching its store.
- **A payment never waits for the back end.** Medusa reads what stands in its own channel.
- **Medusa away:** the work waits and goes on by itself. **Medusa refuses:** the platform sees the store and the reason under `POST /opening/stuck`; `again` goes on from there.

## Not there yet

- **Medusa's payment code must read the channel's account.** Until then the account in the channel has no effect. Asked for in [M15](../plan/REQUESTS-TO-TEAMS.md).
- **Delivery prices and countries** of a new store in Medusa.
- The dashboard's pages, and the store's key locked up for the shop by itself.
- Medusa reads its own settings for some shops when it starts. Whether a new store sells without a restart isn't tried with our Medusa.
