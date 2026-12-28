# Referrals, partners, points and memberships

Rewarding people who bring customers, and customers who come back. **Built: following a referral link to its order, partners with their codes in the dashboard, and, with the back end, what partners earn and who approved it. All of it is off in every shop.** No reward, commission rate, point value, membership price or payout is decided, and the program has no rate of its own. Those are the owner's.

## Who owns what

**RECOMMENDED**, 25 December 2026, and changed on 28 December: the back end now works out what a partner earned, staff approve it, and ERPNext books and pays. The debt so stands in one place, the books. The ERPNext and Bridge teams are asked in [section 9 of the requests](../plan/REQUESTS-TO-TEAMS.md#9-referrals-partners-and-points) and have not answered ([their issue](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/192)).

| Fact | Owner | Why there |
|---|---|---|
| Which link brought an order | The order itself, in Medusa: `metadata.referral_code` and `metadata.referral_at` | It travels with the order, so nobody keeps a second list |
| Which codes exist in a shop, and whose they are | The operator dashboard, under Referral partners. Once it is switched, [the back end](#kept-by-the-back-end), on the same page | Each shop's own staff make and stop them |
| A partner's percentage and days to wait, what each order earned, and who approved it | [The back end](#what-a-partner-earns), on the same page | It knows the code, the campaign, the refunds and the partner's own orders. ERPNext would have to be told all of that |
| The debt to a partner, tax to keep back, and the payment | ERPNext. Staff write the approved amount there, and its number beside it here | It is money in the books |
| Points, levels, expiry | ERPNext's Loyalty Program (the owners' earlier direction: loyalty starts in ERPNext) | Points are a debt of the company, and the till must see the same balance |
| A discount for the friend who was invited | A promotion in Medusa | Medusa works out every price. Not before [M11](../plan/REQUESTS-TO-TEAMS.md) is live: read [Discounts](DISCOUNTS.md) |
| A member's own prices | A customer group in Medusa with its price list, as for [trade prices](../plan/REQUESTS-TO-TEAMS.md#8-trade-prices-for-business-customers) | The same thing under another name |

The shop itself never works out a reward and shows no amount of one.

**Read in the code of ERPNext version 16 on 25 December 2026, not run.** A loyalty program belongs to one company. Points are made when an invoice is submitted, on its whole total, tax and delivery included, less what was returned. An invoice whose points were spent can't be cancelled before the later invoice is. On our shop several companies may sell in one basket, so points would sit in several books: the ERPNext team has to say how.

## How a link is followed

1. Any page of the shop may be opened with `?ref=CODE`: 4 to 8 capitals and digits. Links to a product work as well as links to the front page.
2. The shop keeps the code and the time in a signed cookie of its own (`sf_<shop>_ref`) for as many days as the shop says, 30 when nothing is said. **The newest link counts.** Matlao counts the same way.
3. When the customer saves their address in the checkout, both go on the basket, and Medusa copies them to the order. A basket that is set aside while a payment page is open passes them to its copy.
4. Every order within those days carries the code, not only the first.

What is not a code is left alone: other websites add a `ref` of their own, mostly in small letters. The shop doesn't check whether a code exists, so a made-up one can reach an order. **The mark is a hint, not a right to money.** Whoever pays a reward must match the code with a person, leave out orders of that same person, cancelled and returned orders, and wait until goods can't come back any more.

Search engines see the address without the code, as the page's canonical address. Nothing about the person who sent the link is in it, and the customer isn't shown who it was.

## Partners and their codes

In the dashboard under **Referral partners**, for whoever has the permission `referrals.manage` in the shop. A partner has a name, a code, and if known an email. The code is made by the dashboard or typed, is unique in its shop, and never changes, because orders carry it. To stop a partner, staff choose a last day.

The page asks Medusa for the orders of the last 7 to 365 days and sorts those with a code:

| Shown as | Which orders |
|---|---|
| Paid | Paid in full, not cancelled, nothing paid back |
| Not paid yet | Everything still open, such as cash on delivery |
| Needs a look | Partly paid back, or a payment that went wrong. A person decides |
| Don't count | Cancelled, paid back, or made with the partner's own email |
| Of no partner | A code that isn't on the list, or an order from before the code was made or after its last day. So nobody inherits the orders of an earlier owner of the same code |

With `money.see`, it also shows the goods of the paid orders: after discounts, without tax and delivery, each currency by itself. With `orders.see`, a partner's page lists the single orders, without the customers' names. **Neither works out a reward.** That is a part of its own, [below](#what-a-partner-earns). A partner who orders with another email isn't noticed: whoever pays should look at the orders first. Limits of one look: the newest 2,000 orders, and the page says when there are more.

The history of the shop names the code and never the partner. Partners are in the file with the shop's own data, and come back with [a shop from a copy](../runbooks/HOSTING.md).

## Kept by the back end

**Built and tested on one computer with made-up partners and orders, off everywhere.** With `BACKEND_PARTS=partners` on the dashboard, [the back end](BACK-END.md) keeps the partners and works out the table above from the orders it knows. The page, the permission, the shop's own copy and the history stay in the dashboard, which checks the right and then asks. Partners are then added and changed on the page itself, no longer in the general form.

**Switch on** only when all of this is true:

1. The back end runs, and `BACKEND_URL` and `BACKEND_KEY` are set on the dashboard.
2. The back end has `MEDUSA_URL`, `MEDUSA_ADMIN_KEY` and `MEDUSA_SECONDS`, and its first look at Medusa has reached its end. **Otherwise the page shows too few orders.** It says up to when all orders are in it, or that nobody can tell. The newest five to ten minutes are always still open.
3. This dashboard holds no partner, or `BACKEND_PARTS` is `partners move`: then it copies them once at its start, with the day each code was made, and logs `partners_moved` ([how a move works](BACK-END.md#how-what-customers-ask-is-switched)). With partners and without that word it goes on alone and logs `partners_not_used`.

**Go back:** take `partners` out of `BACKEND_PARTS`. The dashboard shows its own list again, as it was before the move or empty. Partners added meanwhile stay in the back end, unseen, until it is put back.

- **A partner's own orders.** `sales` keeps no customer's email. For orders whose partner has an email, it asks Medusa for theirs each time the page opens, and says only yes or no. Nothing about it is stored, and a corrected email also holds for earlier orders. When Medusa doesn't answer, the page shows no numbers instead of counting too much.
- **What differs:** no limit of 2,000 orders, and an amount is rounded to the smallest coin for each order before it is added.
- **While the back end is away,** the page says so, and so does the download of the shop's own copy, which would not be whole. Following links and ordering don't need it.
- **[A shop from a copy](../runbooks/HOSTING.md)** doesn't bring these partners back: they are in the back end's database. Nothing for that is built.
- **[What a partner earns](#what-a-partner-earns)** exists only here. Going back to the dashboard's own list hides it, and nothing of it is lost.
- **Until the old code goes,** a rule about what counts is changed in both places: `referredOf()` in `dashboard/src/orders.ts` and `backend/src/partners/partners.service.ts`.

## What a partner earns

**Built and tested on one computer with made-up partners and orders, off everywhere.** It comes with `BACKEND_PARTS=partners`, on the page of each partner. Nothing is paid by this program.

1. **Terms.** Staff write down a percentage, the days to wait and the first day they hold for. Without terms an order earns nothing, and nothing is filled in beforehand. Terms are never changed. New ones stand beside the old ones, and the terms of the day (UTC) an order was placed count. They can't begin on a day from which an order was decided about already.
2. **What counts.** The goods after discounts, without tax and delivery, for as much of the order as was paid and not paid back. Each order is rounded to the smallest coin, half a coin up. Each currency stays by itself.
3. **Approval.** An order is ready once it is paid, its days to wait are over, counted from when it was placed, and `Sales.completeUntil()` says that everything up to the end of those days is known. Staff approve single orders or all that are ready. What they saw is sent along: when a figure, or the reason why a person has to look, is different by then, nothing is written and the page shows the new state.
4. **What a person decides.** Orders with the partner's own email, those partly paid back and those whose payment went wrong are never in "all that are ready". Each needs its own yes, or "Earns nothing", which is final.
5. **Afterwards.** When an approved order is cancelled, paid back or otherwise worth something else, the difference is offered as a line of its own, with the percentage that was approved. Lines are never changed: the database refuses it.
6. **Handing on.** What is approved is added up for each partner and currency. Staff write it into ERPNext and then put ERPNext's number here, once: a number stands for one amount. While goods of an approved order came back and that isn't approved yet, nothing is handed on in that currency. When more came back than was earned since, the minus waits for the next orders.

| An order isn't offered when | |
|---|---|
| Its campaign link is newer than the partner's | As in [the profit report](BACK-END.md#how-the-profit-report-counts), so that nobody pays twice for one order. A campaign counts for 30 days |
| The code didn't belong to the partner on that day | The same rule as in the table above |
| It says no shop, and two shops share the sales channel | It could earn in both |

**One difference to the profit report:** it credits a partner's link for 30 days. A shop may follow links for up to 90, and then an older link still earns here.

**Who may do it.** Terms take `referrals.manage`. Approving and handing on take `referrals.approve`, which brings `money.see` along. Of the ready-made roles, the store owner and the administrator have it. A shop where one person sets the percentage and another approves gives the two permissions to two people. Without `money.see` the page shows no amount, and without `orders.see` only how many orders there are.

**Removing a partner** is refused once something was decided about their orders: who was paid for what has to stay readable. A last day stops them. Before that, their terms go with them.

**Not there yet:** these lines in the shop's own copy, a page for the partner, and a way to put right a wrong number of ERPNext.

In the back end: `earnings.ts` has the rules, `earnings.service.ts` the decisions, `migrations/partners/0003_earnings.sql` the tables. In the dashboard: `partner-earnings.tsx`. Tests: `backend/tests/earnings.test.ts`, `dashboard/tests/partner-earnings.test.ts`.

## Matlao

Matlao can put `matlao_click` on links to a shop and take reports of paid orders and refunds, each counted once ([issue 240](https://github.com/WB-DevWorld/Complicated-Storefront/issues/240)). It is a second kind of mark, for sales that Matlao brought, and not built here. Its team reports two decisions of the owner from 13 December 2026 that hold **for Matlao**: no reward for inviting during its pilot, and no commission for creators or affiliates on its shop sales until that shop takes real payments.

## Switching it on

1. The shop's page `privacy` says that the shop remembers for some days whose link brought a customer, and puts it on the order. Whether a country asks for the visitor's agreement first is **UNKNOWN**: a lawyer's question, before it is on in a shop for Europe.
2. In the dashboard, the platform owner ticks "Follow the links of referral partners" in the shop's settings, under Countries and payment. That writes, in the shop's record: `"referrals": { "days": 30 }`, from 1 to 90. A record from the dashboard counts only for shops in [`SETTINGS_MAY_SELL`](PUBLISHED-SETTINGS.md), and only once the page `privacy` is there.

Leave it out to switch it off. Cookies that are there already then count for nothing.

## What comes next

| Piece | Waits for |
|---|---|
| The first partner's terms, and how ERPNext books and pays them | The owner's percentage, and the ERPNext team's answer to R2 |
| A customer's own link on the account page, and who came by it | The owner's decision on what a customer gets for it: a link without a reward behind it is decoration. It also needs a limit, or people would invite themselves |
| Points, paying with points, memberships, badges | The design is in [Points and memberships](POINTS-AND-MEMBERSHIPS.md) |

In the code: `backend/src/partners/`, `dashboard/src/partners.ts`, `src/lib/referral.ts`, `src/settings/referrals.ts`, `dashboard/src/referrers.ts`, `referredOf()` in `dashboard/src/orders.ts`, `dashboard/src/components/referrals.tsx`. Tests: `dashboard/tests/referrers.test.ts` and `dashboard/tests/partners.test.ts` (both ways side by side), `backend/tests/partners.test.ts`, `tests/web/referrals.test.ts`, `tests/unit/referral.test.ts`, and with Medusa's real code in `tests/real/order.test.ts`.
