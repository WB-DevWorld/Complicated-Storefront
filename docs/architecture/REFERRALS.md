# Referrals, partners, points and memberships

Rewarding people who bring customers, and customers who come back. **Only the first part is built: following a referral link to its order. It is off in every shop.** No reward, commission rate, point value, membership price or payout is decided. Those are the owner's.

## Who owns what

**RECOMMENDED**, 25 December 2026. The ERPNext and Bridge teams are asked in [section 9 of the requests](../plan/REQUESTS-TO-TEAMS.md#9-referrals-partners-and-points) and have not answered.

| Fact | Owner | Why there |
|---|---|---|
| Which link brought an order | The order itself, in Medusa: `metadata.referral_code` and `metadata.referral_at` | It travels with the order, so nobody keeps a second list |
| Which codes exist in a shop, and whose they are | The operator dashboard (next piece) | Each shop's own staff make and stop them |
| A partner's rate, what they have earned, what was paid to them | ERPNext: its Sales Partner has a code of up to 8 characters and a rate, and works the commission out on the order and the invoice | It is money in the books, with tax to keep back and returned goods to take off |
| Points, levels, expiry | ERPNext's Loyalty Program (the owners' earlier direction: loyalty starts in ERPNext) | Points are a debt of the company, and the till must see the same balance |
| A discount for the friend who was invited | A promotion in Medusa | Medusa works out every price. Not before [M11](../plan/REQUESTS-TO-TEAMS.md) is live: read [Discounts](DISCOUNTS.md) |
| A member's own prices | A customer group in Medusa with its price list, as for [trade prices](../plan/REQUESTS-TO-TEAMS.md#8-trade-prices-for-business-customers) | The same thing under another name |

This shop never works out a reward and never shows an amount that ERPNext didn't give it.

**Read in the code of ERPNext version 16 on 25 December 2026, not run.** A loyalty program belongs to one company. Points are made when an invoice is submitted, on its whole total, tax and delivery included, less what was returned. An invoice whose points were spent can't be cancelled before the later invoice is. On our shop several companies may sell in one basket, so points would sit in several books: the ERPNext team has to say how.

## How a link is followed

1. Any page of the shop may be opened with `?ref=CODE`: 4 to 8 capitals and digits. Links to a product work as well as links to the front page.
2. The shop keeps the code and the time in a signed cookie of its own (`sf_<shop>_ref`) for as many days as the shop says, 30 when nothing is said. **The newest link counts.** Matlao counts the same way.
3. When the customer saves their address in the checkout, both go on the basket, and Medusa copies them to the order. A basket that is set aside while a payment page is open passes them to its copy.
4. Every order within those days carries the code, not only the first.

What is not a code is left alone: other websites add a `ref` of their own, mostly in small letters. The shop doesn't check whether a code exists, so a made-up one can reach an order. **The mark is a hint, not a right to money.** Whoever pays a reward must match the code with a person, leave out orders of that same person, cancelled and returned orders, and wait until goods can't come back any more.

Search engines see the address without the code, as the page's canonical address. Nothing about the person who sent the link is in it, and the customer isn't shown who it was.

## Switching it on

1. The shop's page `privacy` says that the shop remembers for some days whose link brought a customer, and puts it on the order. Whether a country asks for the visitor's agreement first is **UNKNOWN**: a lawyer's question, before it is on in a shop for Europe.
2. In the shop's record: `"referrals": { "days": 30 }`, from 1 to 90. A record from the dashboard counts only for shops in [`SETTINGS_MAY_SELL`](PUBLISHED-SETTINGS.md), and only once the page `privacy` is there.

Leave it out to switch it off. Cookies that are there already then count for nothing.

## What comes next

| Piece | Waits for |
|---|---|
| Codes in the dashboard: make one for a partner, stop it, see the orders it brought | Being built |
| Partners' commission in ERPNext | The teams' answers, then the owner's rate |
| A customer's own link on the account page, and who came by it | The codes in the dashboard |
| Points on the account page | An address from which the shop can read a signed-in customer's points, then the owner's rules |
| Paying with points | The same, and a way to hold points while somebody pays. Otherwise two orders could spend the same points |
| Memberships | The owner's plan: what members get and what it costs. A paid one also needs a way to renew a payment |
| Badges, challenges, leaderboards | **RECOMMENDED: not before points work.** Without a reward behind them they are decoration, and a leaderboard shows customers to each other |

In the code: `src/lib/referral.ts`, `src/settings/referrals.ts`. Tests: `tests/web/referrals.test.ts`, `tests/unit/referral.test.ts`, and with Medusa's real code in `tests/real/order.test.ts`.
