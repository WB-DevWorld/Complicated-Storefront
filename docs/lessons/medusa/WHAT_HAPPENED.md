# What happened in the Medusa project

14 to 28 December 2026. The long version, task by task, is [PROJECT_HISTORY.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/knowledge/PROJECT_HISTORY.md).

## In short

Medusa is the selling engine: baskets, prices, stock holds, checkout, payment and orders. Products, prices, stock and tax reach it from the PIM and ERPNext through the Commerce Bridge. The Matlao shop sells from it first. Your storefront is the second shop on the same engine. Both were to open on Monday 28 December; that moved, and the owner sets the new day.

| When | What | How | Result on 23 Dec |
|---|---|---|---|
| 14 Dec | Backend built inside Matlao's repository | Medusa v2 without changing its code; our rules added as modules | Working on staging |
| 18 Dec | Own repository, staging, limited access for the Bridge, Ghana tax lines | Every claim in the handover checked against the code first | Tested on staging |
| 19 Dec | Production set up on test money | Unsafe settings refuse to start; a backup was restored to prove it | Deployed, **no products**, so no launch |
| 20 to 21 Dec | One company sells everything; owners became labels | A test basket of two owners had split into two orders; the cause was removed | One basket, one payment, one order |
| 21 Dec | A check for payments without an order | A job compares Paystack with Medusa every 15 minutes | Running on staging |
| 22 to 23 Dec | Release safeguards | Staging takes a version only after its checks; risky files need the owner's yes for the exact commit | Working. `main` is protected since 24 Dec |
| 23 Dec | Delivery choices, plan payments, manual Mobile Money | Merged while switched off | On staging, partly tested |
| 23 Dec | Production moved to three servers | Broken on purpose on one machine first | Running, data copied; each real server was crashed on 24 Dec and the shop came back by itself |
| 24 Dec | A second shop's payments and customer sign-in; Medusa 2.24.3; the promotion repair (issue 78, found by your team) | Changes that also needed your team were tried on staging together | On staging, and on production with the updates of 26 and 28 Dec. Customer sign-in needs your production key and the owner's yes |
| 25 Dec | The opening version | Nothing else is merged until production has it | On staging, checked, then on production |
| 28 Dec | The January release: everything that waited, joined into one | Nine pull requests tested together, one question to the owner | On staging and production the same day, before any customer. A whole purchase on production is still to be tried: it has no shop goods yet |

**Not done:** no real payment or real refund has ever been made, and neither shop is open.

## Decisions that affect a storefront

The full reasons are in [TECHNICAL_DECISIONS.md](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/knowledge/TECHNICAL_DECISIONS.md).

| Decision | Why | What it means for you |
|---|---|---|
| Consolidated Businesses sells every online order on Matlao. In CETECH's own shop, CETECH Ghana sells too (CM-043) | One receipt, one payment, one set of books | One basket and one checkout, whoever owns the goods. The owner's name is a label on the product |
| Tax comes only from ERPNext, inside the price | One source | Never write tax rates in the storefront |
| Delivery is priced before payment | Ghana's Act 772 | Show the delivery price before the pay button |
| Order state and payment stay in Medusa | One owner for each fact | No second copy of orders in the storefront |
| Customers sign in with AccessLobby | One owner for who a person is | A guest's basket carries only an email address. A signed-in customer comes through your server's signed note (CM-036) |

## Problems that cost the most, and what solved them

| Problem | Solved by |
|---|---|
| Launch evening with nothing to sell | Not solved by code. Products depend on another team; ask for one early |
| One basket became two orders | Linking each shop to one company's stock location |
| "Placed" orders were treated as paid | Only a captured payment means paid |
| Pickup vanished after a rename | Finding the old word in stored data, not only in code |
| Told everyone that a team's work was missing | It was on a branch. Fetch all branches |
| A customer charged without an order when a promotion ended (found on a test copy) | Checking the whole basket when payment starts, and keeping the price after that |
| Containers stayed stopped after Docker crashed on staging | A restart setting that also covers a crash of Docker alone |

## One thing to settle

The Medusa register still says that the Medusa team will build the CETECH Next.js storefront later (CM-009). Your README, set by the owner on 23 Dec, gives that work to this project. We read yours as the newer word. **The owner should confirm**, so that both registers agree.
