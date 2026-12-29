# Switching everything on, on staging

The one order in which the parts of [the back end](../architecture/BACK-END.md) go on beside the operator dashboard, and off again. What each setting means is in [Hosting](HOSTING.md#the-back-end-beside-the-dashboard).

**State, 28 December 2026: rehearsed on one computer, switched on nowhere.** `node tests/release/switch-on.mjs <image>` walks all of it with the dashboard's real image, compose file and databases: from nothing to everything on, back step by step, on again in one go, and off in one go. **Not tried:** Dokploy, the real Medusa, Paystack, the Delivery Engine, and signing in to the pages with `profit` and `goods` on. With the other words on together, a walk through the pages with a real Medusa on one computer passed the same day. Production isn't part of this.

## How each step goes

1. **Before:** each Deploy is a turn of its own on AccessLobby issue 367. Whoever looks after our releases writes "started" before it and "done" after it. None between 23:15 and 00:15 UTC. The dashboard's version is under `release` at `/healthz`. **Steps 5, 7 and 8 need a release that holds [pull request 391](https://github.com/WB-DevWorld/Complicated-Storefront/pull/391):** before it their settings don't reach the back end.
2. **The owner** types the lines in the Environment tab of the dashboard's service and presses Deploy, once for each step. The dashboard is away for up to half a minute. The shops don't notice.
3. **Look:** `/healthz` of the dashboard says `"backend":"on"`. Then what the table says. Then the log of `storefront-backend`: no `round_failed`, `medusa_failed` or `not_understood`.
4. **Go on** when the step has run for a day without a fault in the log.
5. **Something is wrong:** undo that step only, with its last column. Go on when the cause is known.

`BACKEND_PARTS` is one line that grows: write the new words behind those that are there, with a space between.

## The order

| | Type | Needed first | Look at | Go back |
|---|---|---|---|---|
| 1 | The four lines of [the first time](HOSTING.md#the-back-end-beside-the-dashboard): `COMPOSE_PROFILES`, `BACKEND_DATABASE_PASSWORD`, `BACKEND_KEY`, `BACKEND_URL` | `OWNER_PERSON_ID` stands there already | Two more containers run. The dashboard's log says `totals_handed_over`. The page From visits to orders shows numbers | Empty `BACKEND_URL` and `BACKEND_KEY`. The dashboard counts by itself again |
| 2 | `BACKEND_PARTS=registry` | | The dashboard's log says `registry_listed` with the number of shops, and not `registry_left_out`. The owner opens `/business` and marks the companies that are their own | Take the word out. The lasting ids stay |
| 3 | `MEDUSA_SECONDS=300`, `STOCK_SECONDS=3600`, and the words `profit orders goods` | `MEDUSA_ADMIN_KEY` stands there. Medusa's team knows that all orders and goods are read once, then only what changed. Write down what one order looks like in the dashboard | The same order looks the same. Sales and profit shows it. Open What sells once: an hour later it shows goods, because only shops whose page was opened are read. No `stock_not_read` in the log | Take the three words out and empty both seconds. Medusa is no longer asked |
| 4 | The word `search` | Two shops that let others find them (`found`, `showsOthers`), or there is nothing to see | After ten minutes the search over all stores finds goods of the other shop | Take the word out. The pages are gone a minute later |
| 5 (from 391) | `PARTS_SECONDS=300` and the word `parts` | Steps 2 and 3. Medusa's team agrees **before anybody presses** Sent or Pay back on these pages: that writes there. By itself this only reads | The earlier orders stand under `/business/<store>/orders` after about five minutes | Take the word out and empty the seconds. Orders that came meanwhile are taken up when it is on again |
| 6 | The words `sellers catalogue` | Step 2. Medusa's team agrees before the first offer is approved, because that makes a product there | Sellers and Sellers' offers are in the menu. Nobody can apply until the owner opens a store under Sellers, Terms and settings | Take both words out. What was written stays. Products that were made stay in Medusa: take them off sale there |
| 7 (from 391) | The word `ledger` | Step 2. To compare with Paystack too: `PAYSTACK_SECRET_KEY` (a **test** key), `LEDGER_SOURCES=cetech-shop`, `LEDGER_COMPARE=yes`. It only reads there | `/business/<store>/money` opens. With the comparison, `ledger_compared` in the log after 02:00 UTC. For a store with several sellers, choose under "How money is handled here" **before the first sale**: as it comes, Paystack gives each seller their share with the payment, and nothing is left to pay out later | Take the word out and empty the three |
| 8 (from 391) | `RECEIVING_KEY` (a **test** key), `PLANS_CHARGING=test`, `PLATFORM_DOMAIN`, `OPENING_LIKE=cetech`, and the words `opening delivery` | **The owner's yes.** `VAULT_KEY` on the dashboard and the shop. [The platform's addresses](../architecture/DOMAINS.md) lead to the shop. Medusa's team agrees, because every new store gets a sales channel and a key there. The shop named in `OPENING_LIKE` has its countries and ways to pay. One plan is written and offered | An approved company sees the page Open a shop. Try one made-up company from the invitation to a published shop. It can't sell yet: see the known limits. Once Medusa's own server checks signatures, [`CORE_SIGN_KEY`](../architecture/OPENING-A-STORE.md#who-gets-the-money-is-signed) comes too | Take both words out and empty the four. Shops that were opened stay, and nobody can open another |

Two steps may share one Deploy only when neither reads or writes Medusa: 2 with 4, but not 3 with 5. Then look at both.

## Not yet

| What | Waits for |
|---|---|
| The words `service`, `partners`, `move`, `trade`, `mail`, and `MAIL_SENDERS`, `MAIL_PASSWORDS`, `HELP_LINK_KEY` | The owner's yes: customers' names and messages would move to the back end, or emails would leave from it |
| The word `help` | The sellers' pages, and the first store owner who isn't one of us. It reads and writes nothing, so it can be tried on staging at any time. What the pages leave open is in [help pages](../architecture/HELP-PAGES.md#writing-a-page) |
| The word `privacy` | What [one person's data](../architecture/ONE-PERSONS-DATA.md) says a lawyer has to confirm. Erasing can't be undone |
| The word `joining` | The owner’s yes, because strangers’ email addresses are then kept, and [what stands there](../architecture/ASKING-TO-JOIN.md#switching-it-on). It needs `sellers` or `opening`, and then a tick for each shop |
| `DELIVERY_SECONDS` and the keys of Delivery HQ | Delivery HQ runs on no server yet |
| `marketplace` in a shop's record, and a plan that is also for marketplaces: with one, a business can [open a marketplace](../architecture/OPENING-A-STORE.md#a-marketplace) | [A payment that can be divided](../architecture/BUYING-FROM-SEVERAL-SELLERS.md#switching-it-on). Medusa must also be able to ask the back end how to divide it, and today no other container can reach it: that needs `QUOTE_KEY` here, the same value as `CORE_QUOTE_KEY` at Medusa, and `CORE_URL` there. Customers also need a sign-in in that shop, or nobody can open a dispute or rate a seller |
| `PLANS_CHARGING=yes`, a live key anywhere | The owner's yes. `RECEIVING_LIVE` and `LEDGER_LIVE` are left out of staging's file, so a live key does nothing there |

## Known limits

- **Shops of different brands in one sales channel.** The orders there belong to nobody, and the log names the shops under `registry_left_out`. Staging's shops share one channel, so give them all the same brand or none before step 2.
- **A way of delivery** reaches Medusa only once that seller's first goods are there. Then it goes by itself, though the set-up calls that step done before.
- **Pages that are still being built:** a seller's receiving account (without one nobody can pay for their goods), a seller's ways of delivery in a marketplace, adding products to a store of one business, and opening a marketplace.
- **New goods** show in the shop's lists after up to five minutes.

## Everything off at once

Empty `BACKEND_URL`, `BACKEND_KEY` and `BACKEND_PARTS`, and Deploy. The dashboard and the shops work alone, as before step 1. The back end goes on running and reading until `storefront-backend` and `backend-backup` are stopped in Dokploy; emptying `COMPOSE_PROFILES` alone doesn't stop them. Its database stays, so switching on again goes on where it stopped, and nothing is there twice. What visitors did in between was counted by the dashboard, and is handed over then.

What was made elsewhere meanwhile isn't undone: products, sales channels, parcels and refunds in Medusa, and test accounts at Paystack.
