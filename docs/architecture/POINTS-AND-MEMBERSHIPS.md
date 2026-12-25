# Points and memberships

**DESIGN ONLY, nothing is built.** Written 25 December 2026. Which benefits a member gets, what a membership costs and what a point is worth are the owner's decisions, and none is made. The parts of [Referrals](REFERRALS.md) that are built don't need any of this.

## One record of what a customer has earned or bought

Points, a membership and a badge answer the same question: what does this customer have, since when, why, and until when? So they share one record, in **ERPNext**, and nobody else keeps a balance. The shop, the till and Matlao read it.

**Read in the code of ERPNext version 16 on 25 December 2026, not run.** Most of it is there already:

| What | In ERPNext | One line says |
|---|---|---|
| Points | Loyalty Point Entry | Customer, company, points (less than nothing when spent), the invoice behind it, expiry date, and a reason when staff gave them |
| Level | The level on the Loyalty Program, kept on each entry | Which level the customer was in |
| Membership, free or paid | Subscription, with a Subscription Plan that points to an item with a price and a period | Customer, company, plan, start, end of the paid period, and a status: trial, active, days of grace, unpaid, cancelled, completed |
| Badge, milestone | **Nothing.** To be counted from the same orders when wanted, not kept by hand | |

A membership is **sold like a product**: the plan's item is invoiced, so tax, money back and the books work as for anything else.

The rest of the platform needs one answer to "what does this customer have now?", and not ERPNext's tables. That is one address for servers only, an addition to [R5](../plan/REQUESTS-TO-TEAMS.md#9-referrals-partners-and-points):

| Part | Holds |
|---|---|
| Whose | The number from the sign-in, never an email alone; and the shop |
| `points` | Balance, what they are worth in the shop's currency, and how many end on which day |
| `level` | Its name, and what is still missing for the next |
| `memberships` | Plan, status, valid until, whether it ends by itself |
| `history` | The lines behind the numbers, so that a customer can check them |

## What a membership opens

Each benefit is kept to by whoever already decides that thing. **The shop hides or shows; it never enforces a price.**

| Benefit | Who keeps to it | How |
|---|---|---|
| Members' prices and offers | Medusa | A customer group with a price list, and promotions for that group. The Commerce Bridge puts a customer in while the membership is active, and takes them out when it ends |
| Free or cheaper delivery | Medusa | A promotion on delivery for the same group |
| Products only for members | Medusa, at the basket | Hiding a product in the shop is not enough: its address can be guessed. **UNKNOWN** how Medusa refuses it at the basket: the Medusa team has to say |
| Pages only for members | The shop | A tick on the page, asked on the server for each visit. Never kept in the page cache or for offline use |
| More points for each purchase | ERPNext | A Loyalty Program of its own for the group |

## The life of a membership

| Step | What happens |
|---|---|
| Joins, free | Signed in, agrees to the terms. ERPNext starts the plan |
| Joins, paid | Orders the plan's product. It starts when ERPNext has the payment, not when the customer comes back from the payment page |
| Renews | **First version: by hand.** The customer gets a reminder and pays again, by mobile money or card. Taking money by itself needs the customer's standing agreement and a payment service that keeps the card, which nothing here does today |
| Isn't paid in time | Benefits stay during the days of grace, then end by themselves. Nothing is owed |
| Cancels | On the account page, in one step, as easy as joining. It stays until the end of the paid period |
| Wants money back | As for any order, by the owner's rule |

If ERPNext doesn't answer, the shop shows the account page without points and membership, and says so. Prices stay right, because Medusa has the group. Nobody is told that they have nothing.

## Several shops, several companies

A Loyalty Program and a Subscription belong to **one company**. So the safe start is: points and memberships count in the shops of the company that gave them, and each shop says so. Points that work across companies are a debt of one company paid by another, and need an agreement in the books first ([R4](../plan/REQUESTS-TO-TEAMS.md#9-referrals-partners-and-points)).

Not the same thing: Matlao's own plans for sellers, and [trade prices](../plan/REQUESTS-TO-TEAMS.md#8-trade-prices-for-business-customers), which staff approve and nobody buys. A customer may have trade prices and a membership. Which price wins is Medusa's rule for groups: to be tried before both are on.

## Badges, challenges, leaderboards

**RECOMMENDED: only after points work,** and only with a reward that ERPNext can book, such as extra points at the tenth order. No public leaderboard of customers: it shows people's purchases to strangers. A list of partners by paid orders is in the dashboard already, for staff.

## In which order

1. The teams' answers to R4, R5 and R6.
2. The owner's decisions: what a point is worth and when it ends; the first membership, its benefits, price and days of grace; what is given back on cancelling.
3. Read only: points and membership on the account page, for one test shop.
4. A free membership with members' prices. It tries the whole way without money.
5. A paid membership, renewed by hand.
6. Paying with points, once [R6](../plan/REQUESTS-TO-TEAMS.md#9-referrals-partners-and-points) holds them safely.
