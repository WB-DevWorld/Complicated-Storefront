# Operations

Watching the platform, reading its log, copies of data, and what to do when something breaks. Set-up, releases and going back are in [hosting](../runbooks/HOSTING.md); this page doesn't repeat them.

**State on 24 December 2026:** staging is online since about 10:16, and production is not. What follows is **VERIFIED** as built and rehearsed. Recovery has not been practised on the real server.

## Watching

| Signal | Where | Tells |
|---|---|---|
| `/healthz` on the hosting name | Browser, router, Dokploy | 200: the release number and whether settings came from the `file`, the `dashboard` or its `copy`. 503: it can't serve |
| `/healthz/shops`, with the dashboard's key | The same, and the records in use | [How each shop is](../architecture/PUBLISHED-SETTINGS.md#how-each-shop-is) |
| [The alarm](../runbooks/HOSTING.md#the-alarm), every minute, once the owner has set it up | A phone | The shop, a product page or Medusa doesn't answer |
| "Live check", planned every hour, in practice every few hours. Switched off since 27 December 2026, 20:03 UTC | GitHub, Actions | The online shops answer from outside. A red run is an alarm too |
| "Search engines", every night | GitHub, Actions | Broken links, wrong search data |
| `/health/alerts` on the shop's and the dashboard's hosting names | The alarm, and AccessLobby's monitoring once it is asked | `ok` or `attention`, for each kind of trouble. See [the alarm pages](#the-alarm-pages) |
| Log lines with an `event` | Dokploy, the service, Logs | See below. Kept: 5 files of 20 MB for each copy of the shop |
| `vital` lines | The same log | How fast real visits are |
| Medusa's own alarm | Medusa's team | Paid, but no order |

**Gap on 25 December 2026:** the alarm is built and rehearsed, and not switched on: it needs [15 minutes of the owner](../runbooks/HOSTING.md#the-alarm). Until then nobody's phone rings; a red run sends an email to whoever follows the repository on GitHub. **RECOMMENDED** before the first real customer, with [two named people for each week](SUPPORT-AND-NIGHT-DUTY.md).

## The alarm pages

`GET /health/alerts` needs no key, so it says that something is wrong and never what, how often or where. The numbers are in `src/lib/trouble.ts`: they count ten minutes, in one process, and end by themselves. **Each copy of the shop counts for itself:** with two copies it can take nearly twice as many failures before one says `attention`, five instead of three for orders. And the router asks the copies in turn, so read the page several times in a row and take the worst answer, as the alarm does.

| Check | Where | `attention` means |
|---|---|---|
| `serverErrors` | Shop, dashboard | Five pages or forms failed. Look for `server_error` in the log |
| `ordersNotMade` | Shop | Medusa refused or didn't answer three times when a basket should have become an order. Look for `complete_failed`: somebody may have paid |
| `signInFailures` | Shop, dashboard | AccessLobby was away, or our settings for it are wrong, ten times. A person who isn't allowed in doesn't count |
| `backEnd` | Dashboard | [The back end](../architecture/BACK-END.md) doesn't answer. `off`: it isn't used |
| `jobs` | Dashboard | A job of the back end waits more than ten minutes, or was given up and waits for a person. `unknown`: the back end is away |
| `copies` | Dashboard | A copy of a database on this server failed ([hosting](../runbooks/HOSTING.md#the-operator-dashboard)). `unknown`: none was made yet |

[The alarm](../runbooks/HOSTING.md#the-alarm) reads the shop's. **Not yet watched by anybody:** the dashboard's.

## Collected faults

The shop, the dashboard and the back end can send each fault to one place that groups them, with the line of code: GlitchTip, which AccessLobby's monitoring already holds, or anything else that speaks Sentry's protocol. **Off** until `ERRORS_DSN` is typed on a server.

- **What goes:** the kind of fault, its words with quoted text, emails and long numbers taken out, the page as a pattern, the shop, the release, and the steps in the code. **Never** an address that was asked for, a header, a cookie, or what somebody typed. So our own few lines send it (`src/lib/collect.ts`) and not Sentry's package.
- **From the back end** also `job_gave_up` and `round_failed`.
- **At most 20 a minute** from each process, nobody waits for it, and when it can't be sent the log still has it.

**Tried on 28 December 2026** on one computer with GlitchTip 6.2.6: the faults arrived in groups, with file and line. It needs GlitchTip's `SERVER_ROLE=all_in_one`, as the monitoring has it. Without it GlitchTip says "200" and shows nothing.

## What the log says

| Event | Serious? | Do |
|---|---|---|
| `complete_failed` | **Yes, if it repeats.** Somebody may have paid | Look up the basket's number in Medusa. If it is paid, Medusa's own message makes the order; if not after some minutes, tell Medusa's team |
| `charge_unclear` | **Yes, it stops sales abroad** | Medusa sent no exact amount for a payment in another currency, or one that doesn't fit. Nobody was charged. Tell Medusa's team the basket's number. If it repeats, take the country out of `checkoutCountries` ([how it works](../architecture/SELLING-ABROAD.md#the-amount-on-the-payment)) |
| `server_error` | **Yes, if there are several in a minute** | A page or form failed, and the visitor saw an error. `page`, `reason` and `storefront` say where. "Medusa did not answer" or "Medusa answered 5…": look at Medusa first. Anything else is ours: give the line, with its `digest`, to whoever works on the shop |
| `shop_away` (Worker) | **Yes** | Open `/healthz`. See "The shop is down" |
| `settings_refused` | For that shop | The reason is in the line, and staff see it in the dashboard. Correct the record there. The shop keeps the last good one |
| `limits_store_failed` | No, unless it lasts | The store in which [all copies count visitors together](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts) doesn't answer. The shop is open, and each copy counts for itself until `limits_shared`. At most one line a minute from each copy. Look at that store |
| `settings_unavailable`, `settings_copy_failed` | No, unless it lasts | The shop goes on with what it has. Look at the dashboard |
| `sign_in_failed` | If there are many | Compare with AccessLobby's status. Guests can order |
| `trade_request_not_sent` | Yes, for that business | It was told so and can try again. Look at the Bridge and ERPNext |
| `trade_request_not_kept` | Yes, for that business | The same. Look at the dashboard and the back end |
| `trade_request_failed`, `trade_request_waits` (back end) | No, unless it lasts | It is tried again for about 38 hours. `waits`: the shop has no login in `TRADE_LOGINS` |
| `trade_request_stopped` (back end) | **Yes** | ERPNext refused it, or was away too long, and nobody is told by itself. Take it over by hand |
| `order_email_failed` | If it goes on | The reason is in the line. The email is tried again. "Not handed over": look at the dashboard and the back end |
| `order_email_too_old`, `message_too_old` | **Yes, for those customers** | Their email never went out. The order is safe. Write to them, and look why it took 12 hours |
| `message_not_sent` (back end), `mail_not_passed_on` (dashboard) | If it goes on | Look at the mail service, or at the back end |
| `orders_away` (dashboard) | No, unless it lasts | Staff can't see their orders for now. Look at the back end |
| `return_request_failed` | Yes, for that customer | They were told so and saw the phone and email. Look at the mail service. Staff may have got it all the same |
| `help_message_failed` | Yes, for that customer | They were told so and saw the other ways to reach the shop. Look at the mail service |
| `request_not_kept`, `requests_unavailable` | No, unless it lasts | Messages go to the shop's mailbox meanwhile; answers wait. Look at the dashboard |
| `wanted_failed` | Yes, for that customer | They were told so, and what they typed is kept in their browser. Look at the mail service and the dashboard |
| `back_not_known` | No, unless it lasts | Customers hear later that something is back. Look at Medusa and the dashboard |
| `answer_not_sent` | Yes, for that customer | Staff see it beside the answer and can send it again. Look at the mail service |
| `quote_request_failed` | Yes, for that customer | The same as for a return |
| `customer_not_made` | At once | Medusa refused to make a customer, and not because the email is taken. The order pages show an error, and guests are not touched. 401: the customer's token did not reach Medusa, or Medusa no longer takes it |
| `customer_not_on_basket`, `account_left_out_of_checkout`, `own_prices_failed` | If there are many | The order goes on as a guest's, or with public prices. Look at Medusa's sign-in |
| `newsletter_failed` | If it repeats | People can't sign up. Look at the list software and at Forward Email |
| `newsletter_full` | If it is a surprise | Somebody may be sending many addresses. Otherwise raise the shop's daily limit |
| `renew_failed` | If there are many | Medusa is slow or away |
| `delivery_ahead_failed` | If it goes on | Medusa is slow or away, or its delivery set-up for that country is broken |
| `picture_failed`, `icon_failed`, `pictures_not_kept`, `picture_not_fetched`, `picture_not_kept` | No | The page shows without it, or with the original picture. Look at the picture's site |
| `shop_busy` | If it lasts more than a few minutes | More was asked than the shop could make, so some visitors were asked to wait a moment. [What to do](../runbooks/HOSTING.md#too-many-requests) |
| `visitor_unknown` | Repair it soon | The shop works, without limits. A shop with an edge key: the Worker sent no address, or somebody asked the server directly with the key. Without one: `ADDRESS_FROM` is missing, or the router doesn't see who called ([whom a limit counts](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts)) |
| `visit_not_sent` | No, unless it lasts | Page views are lost, customers notice nothing. Look at Umami on the monitoring server |
| `vital` | No | Numbers, not a fault |
| `domain_service_failed`, `domain_step_failed`, `domain_round_failed` | No, unless it lasts | Domains in use go on. New ones wait. Check the dashboard's Cloudflare token and its way to DNS |
| `draft_not_understood` (dashboard) | No | One shop's preview is missing. Open its draft in the dashboard and save it again, or go back to an earlier version |
| `medusa_failed` (dashboard) | No, unless it lasts | Staff can't see their orders for now; the shop doesn't notice. Status 401 or 403: the key in `MEDUSA_ADMIN_KEY` is wrong or revoked |
| `wants_not_sent` (dashboard) | No, unless it lasts | [What customers ask for](../architecture/ASKED-FOR.md#sent-to-erpnext-by-itself) doesn't reach ERPNext; it is sent later and nothing is lost. Status 401 or 403: that shop's login in `ERPNEXT_LOGINS` is wrong, or the tick on its Store Connection is off. Status 0: ERPNext didn't answer |
| `totals_not_sent`, `totals_refused`, `totals_failed` | No, unless it lasts | Customers notice nothing. The dashboard is away, or older or newer than the shop. Refused numbers are lost |
| `dispute_not_carried_out` (back end) | If it goes on for an hour | A decision that is due couldn't pay back or free the money. It is tried again every 15 minutes. Look at the refunds of that part of the order |
| `sellers_unavailable`, `seller_not_told` | No, unless it lasts | The dashboard or the back end is away. An order's page shows no sellers, or what a customer wrote to one was not saved, and the page says so |

Our lines hold no name, address or email. Keep it so. Next.js prints each error itself too, in Medusa's own words when Medusa refused something, so treat the log as private. The databases log in Postgres's short form (`log_error_verbosity=terse`): the error and the command, without the row it refused.

## Copies and recovery

| What | Copied | Bring it back |
|---|---|---|
| Code, records in `config/`, documents | GitHub, and every clone | Clone |
| Images of releases | GitHub's registry | Go back by release |
| Orders, customers, payments | Not here: Medusa's team | Medusa's runbook |
| Prices, stock, product texts | Not here: ERPNext and PIM | Theirs |
| The dashboard's database, pictures included | Before each release and every 24 hours, kept 14 days and at least the newest 7, **on the same server** | [The steps](../runbooks/HOSTING.md#the-operator-dashboard), rehearsed |
| The newsletter's list | Every 24 hours, kept 14 days and at least the newest 7, **on the same server** | By hand from a copy. Not rehearsed |
| `SESSION_SECRET` and the other values typed on the server | **Not copied by us** | The owner keeps them in a password manager. **RECOMMENDED**, and UNKNOWN whether it is done |

## If a whole part is lost

The shop stores nothing that lasts, so it can be put up anywhere the images and the settings are.

| Lost | Effect | Way back | Time |
|---|---|---|---|
| One copy of the shop | None: the other takes over | By itself | Seconds, rehearsed |
| A bad release | Doesn't take over, or is put back | By itself on staging, one action for production | Goal: 10 minutes. Not tested on a server |
| The shop's server | The Worker shows "Back in a moment" | New server, Dokploy, the same settings, the branch `deploy-production`, new DNS address | UNKNOWN |
| The dashboard's server | Shops go on. Staff can't publish | [New server, one script](RECOVERY.md#the-whole-server-is-gone), **if copies were kept elsewhere** | Under a minute between throwaway machines. On a real server UNKNOWN |
| `SESSION_SECRET` | Every basket is empty and private order links stop working; no order is lost | A new value | Minutes |
| GitHub | No releases. What runs goes on | Wait | |
| Medusa | No products, baskets or orders | Medusa's team | Theirs |

**RECOMMENDED:** send the dashboard's copies to another place before staff put real work in it, and practise a move to a new real server once. Both are built and tried on throwaway machines, and wait for a bucket: [copies elsewhere, and a lost server](RECOVERY.md).

## When there is an incident

**Each kind of trouble, step by step,** for people who don't work on the code: [when there is trouble](../runbooks/TROUBLE.md). Who is called, and what may wake them: [support and night duty](SUPPORT-AND-NIGHT-DUTY.md).

1. **Say it.** Tell the owner what customers see and since when. One person leads.
2. **Stop the harm first,** and look for the cause after:

| Harm | Do |
|---|---|
| Payment goes wrong | [Close payment](../runbooks/HOSTING.md#close-payment). Placed orders are safe in Medusa |
| A flood of requests | [Too many requests](../runbooks/HOSTING.md#too-many-requests) |
| A bad release | Go back: [hosting](../runbooks/HOSTING.md#when-something-is-wrong) |
| The shop harms the website beside it | Switch the path off |
| A key may be known to others | Replace it where it was made, then on the server, then restart. Removing it from a file is not enough |
| Somebody sees another person's data | Take the shop off, keep the logs, and tell the owner at once: the law may set a deadline |
| Wrong prices | They come from ERPNext through Medusa. Close checkout, and tell both teams |

3. **Keep the evidence:** the log lines, the release number from `/healthz`, the time in UTC. Not in a public issue, if it says how to do harm.
4. **Repair, and check from outside** as a customer would.
5. **Look for people it hurt:** paid without an order, charged twice, order with a wrong price. Medusa's records decide.
6. **Write a lesson** within two days in [lessons learned](../../LESSONS_LEARNED.md), and correct the runbook you used.

## The shop is down

1. `https://<hosting name>/healthz`. No answer: look at the server and Dokploy. `built without ASSET_ORIGIN`: a wrong image, go back. Only `ok: false`: a setting or the record; the log says which.
2. Healthy, but the public address isn't: look at the Worker and Cloudflare.
3. Pages open without products: Medusa. Ask its team.
4. Only some visitors: Cloudflare's rules may be stopping them.

## Regular work

| How often | What |
|---|---|
| Every day, once open | Red runs on GitHub; `complete_failed` in the log |
| Every week | Findings of the nightly search check; updates of packages with security repairs |
| Every month | Space on the server ([rules](STORAGE.md)); that the newest copy of the dashboard's database exists |
| Every three months | Put a copy back on a test machine; who may still publish, release or sign in to the servers |
| Before a campaign | The Worker's daily limit; `pnpm load` at a quiet time, after asking |
