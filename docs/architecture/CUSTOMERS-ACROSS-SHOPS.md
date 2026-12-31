# One account, many shops

**Built and tested with six pretend shops on 25 December 2026. The rules are on in staging's test shops, and off in the live shop.** AccessLobby knows three staging shops since 26 December ([the request](https://github.com/WB-DevWorld/AccessLobby/issues/397)): `/intl`, `/atlas`, which takes a shared sign-in, and `/furniture`, which keeps to itself. One account, and a second person on the same browser, went between the three on staging that day at 16:29 UTC, with the real AccessLobby and Medusa: 19 of 19 steps (**VERIFIED**, release `dbd9a1d`, `tests/live/shared.mjs`). Not tested there: signing up, buying in the two new shops (nobody can pay in them), and the shops whose rules turn customers of other shops away (`/electronics`, `/books`), which have no sign-in yet. Each shop's owner sets the rules in the dashboard, under "Customers of other shops". The dashboard runs on staging since 26 December 2026. Until a shop is named in `SETTINGS_MAY_SELL`, its file on the server still decides on sign-in and payment.

A customer has one AccessLobby account for every shop. That says who they are, and nothing more. Each shop decides whether they may come in, and the customer decides whether they want to.

| Question | Who answers it |
|---|---|
| Is this really Ama? | AccessLobby |
| May Ama have an account in this shop, and what may Ama do here? | The shop's `access`, checked on the server |
| Does Ama want this shop to know them? | Ama, on a page of the shop |

## The settings

`access` in the shop's record (`src/settings/access.ts`). Everything is closed until the shop opens it.

| Setting | When on | When left out |
|---|---|---|
| `found` | Other shops may name this one on their page of shops | No |
| `showsOthers` | This shop has that page, `…/shops`, with a link in the footer. A shop with its own footer menus gets it below the last one, unless staff put it in a menu | No |
| `sharedSignIn` | Somebody signed in at AccessLobby comes in without typing a password again | No: whoever is new here signs in here once |
| `visitors.join` | Customers of other shops may use their account here | Yes |
| `visitors.buy`, `visitors.review`, `visitors.trade` | They may order while signed in, write reviews, ask for trade prices | Yes |

**In the dashboard** (`dashboard/src/visiting.ts`) each shop has one line, which counts within about 15 seconds of saving, without a publish. Whoever has the permission `access.manage` in that shop may change it, and nobody reaches another shop's. A shop without a line sends no `access`, and what the server's file says holds. A copy of a shop starts without one. Every change stands under "Who did what". Only the platform owner can remove a line, because a shop without rules takes everybody.

**A record without `access` works as before these rules existed:** everybody who signs in is a customer, and nothing is asked. The live shop is such a record. Browsing needs no account in any shop.

The page of shops names only those that chose to be found, are open and serve the visitor's country. Each stands there in its own colours, with its logo and up to three of its newest products at its own prices, so `found` also means that other shops may show these. With the [search over all stores](SEARCH-ALL-STORES.md) switched on it covers all its products. A shop whose products can't be read is still named. The link "go there with my account" needs `sharedSignIn` in both shops.

## What happens at sign-in

1. **The shop takes part.** AccessLobby recognises the browser. A customer of this shop is in. Anybody else sees who they are signed in as, and what this shop keeps, what stays theirs, and "Use my account here" or "Not now". Until they agree, Medusa is asked nothing but whether they are already a customer, and nothing is saved.
2. **The shop keeps to itself.** Whoever is new in this browser is sent with `prompt=login` and `max_age=0`. On return, `auth_time` in the token must be later than the moment they left; 5 seconds are allowed for clocks that differ. If it isn't, or is missing, they are asked once more and then refused. A person who changes the address by hand gets no further.
3. **`visitors.join` is off.** Somebody who came with a shared sign-in is asked to sign in at this shop itself. Then they are its own customer, with the same account and password.

Whoever proved who they are at the shop itself is its own customer: the rules for visitors don't apply to them. So a shop that stops taking part never shuts out people who use it directly. Without being asked for the password, `auth_time` counts to the second: somebody who typed it in another shop a moment ago is still asked first.

## Where it is kept

On Medusa's customer record, one entry for each shop: `shop_<id>` with `how` (`direct` or `shared`), `joined` and `left`. Medusa merges entries by name, so other systems' entries stay (**VERIFIED** on Medusa's real code by `tests/real/account.test.ts`). The shop's server reads and writes only its own entry, and the browser never gets the customer's key.

- The entry is there to remember, never to prove: Medusa lets a customer's own token change it. That token never leaves the shop's server. No price, discount or trade right may depend on it; those are Medusa's customer groups ([the agreement](https://github.com/WB-DevWorld/CETECH_Medusa/issues/89)).
- Medusa gives the whole customer record to every shop that signs this person in. The app reads only the shop's own entry. Before a shop of another company joins the same Medusa, the owner must decide about that.
- A customer who has ordered in the shop before counts as its own, without an entry.
- The account page says since when the person has used their account here, and whether they came from another shop.
- "Stop using my account in this shop", on the same page, writes `left`. The shop then shows no orders or addresses until they agree again. The seller keeps the orders.
- `customer_joined` and `customer_left` go to the log, with the shop and how, never with who.

Every page and form asks `mayDo` or `hold` in `src/auth/customer.ts`. Hiding a button is never the protection.

## Limits

- A shop learns that somebody proved who they are elsewhere. It can't learn in which shop or app, and it doesn't tell the customer's other shops.
- `visitors.buy` stops the signed-in order. The same person can sign out and order as a guest, as anybody can.
- A shop without `medusa.customerKeyEnv` has no customer records, so it can't remember who agreed. It shows no orders or addresses either.
- Leaving counts at once on the copy of the app that took it, and within a minute on the others.
- AccessLobby lists the shop among the person's connected apps as soon as they sign in, before our question. If they say no, it stays there until they remove it. The page says so.
- Asked for a password again, AccessLobby shows the name it knows in this browser, with a link "Not you?" for another person. The first person doesn't have to sign out, and stays signed in in their own shop. Tried with two people on AccessLobby staging on 26 December 2026. The sign-in page of a shop that keeps to itself says what to press.
- "Sign out everywhere" in one shop ends the sign-in for all of them.
- AccessLobby has no setting for "never use a shared sign-in", so our server enforces it.

## For a new shop

One registration at AccessLobby for each address of a shop, filed by a person or [from the dashboard](SIGN-IN.md#asking-for-accounts-of-a-new-shop). Its client id goes in `signIn` ([steps](SIGN-IN.md#switching-it-on-for-a-shop)). Shops run by other companies can't register there yet, so their customers order as guests ([decision](../decisions/sign-in-door.md)).

`tests/web/shared-sign-in.test.ts` holds each rule above, with six shops on one pretend AccessLobby and one pretend Medusa.
