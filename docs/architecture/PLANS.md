# Plans: what a store may use and pays for

A plan is a price for each month, a share of each sale, free days to try it, and limits. **No figure is in the code or in this repository.** The platform's owner types them in the dashboard, under Plans, and until then there is no plan. The area `plans` in `backend/` keeps them. Code: `backend/src/plans/`, `backend/migrations/plans/`.

**State, 28 December 2026: built, and on no server.** VERIFIED by `backend/tests/plans.test.ts`. Nothing collects the money yet: a charge is a line that says what a store owes.

## Rules

| Rule | Why |
|---|---|
| A new price is a new row. A store keeps the terms that it chose | Nobody pays more than they agreed to. To move a store, somebody chooses the plan again for it |
| A new plan isn't offered until the platform says so. The platform can give a store one that isn't offered | Special agreements, and our own companies |
| `feeFor(store, moment)` answers with the share of a sale, or with null | Null means that nothing was agreed, so nobody can pay there. Whoever takes the fee keeps it with the payment |
| `limitOf(store, what)` answers how many `products`, `people` or `domains`; null is no limit | Whoever adds one asks first. A store without a plan, such as ours, has no limit |
| A change counts at once. When the running month is already charged, it counts from the next one | Nobody pays twice for a month |
| A business has the beginning **once**, not once for each store: some free days, and after them some months at a lower price. Both are part of a plan's terms, and either can be left out | Otherwise every new store would be free again. Whoever changes the plan in the cheap months keeps those that are left |
| A month runs from the first paying day to the same day of the next month, or that month's last day | `months.ts` |
| Each store owes a month once. Only stores that are open or paused owe anything, and never for months gone by | The database refuses a second charge |

A plan with `marketplace` may be chosen by both kinds of store, any other by single-brand stores only. What a marketplace takes from its sellers isn't here: those are the terms of a seller place, in the registry.

**Three ways to pay.** A business first chooses a price for each month, a share of each sale, or both, and then a plan of that way (decided by the owner, 28 December 2026). A plan's terms say which way it is: a price, a share, or both. So the owner writes one plan for each way, and may give them the same name. The change of a plan can change the way too. A way without a plan isn't shown.

**Events:** `plans.changed` (other terms count now), `plans.charge_made` and `plans.charge_settled`, for the ledger.

## Switching charges on

`PLANS_CHARGING` is empty, so nobody is charged. With `test` the charges are written and marked as a test. With `yes` they are real. **`yes` needs the owner's yes, prices from the owner, and a way for stores to pay.** Amounts are whole minor units (pesewas, cents), and percentages are hundredths of a percent: 250 is 2.5 percent.

## What a plan limits

| Limit | Counted | Where it holds |
|---|---|---|
| People | Everybody with access now, owners too. Not whoever is switched off or whose last day is over | The dashboard, when somebody is invited, accepts, is switched on again or gets a new last day |
| Web domains | The shop's own domains, also those that don't work yet. Not its first address | The dashboard, when one is added |
| Products | What the store sells itself: on sale, paused, or waiting for somebody to show it. Not its sellers' offers | The back end, when a product is put on sale or somebody asks for it ([offers](OFFERS.md#from-draft-to-shop)) |

- **A smaller plan takes nothing away.** Whoever works there stays, and only the next one is refused.
- **Asked by the dashboard's server for itself** (`plans/limits`), because an administrator who invites somebody has no right to see the plan. It says only the plan's name and limits.
- **Back end away:** nobody new comes in, and taking access away still works.
- **The platform's own shops have no plan**, so no limit. The platform owner can also add a person under Staff, past the limit.

Code: `roomFor` in `dashboard/src/opening.ts`, tried by `dashboard/tests/opening.test.ts`. For products `roomFor` in `backend/src/catalogue/offers.service.ts`, tried by `backend/tests/catalogue.test.ts`.

## Which currency

- **A plan is written in one currency.** The platform is international, so its owner chose US dollars on 28 December 2026.
- **The account goes by the company's country**, not by the plan: a shop in Ghana has a cedi account and may hold a dollar plan. The list is `PAID_OUT` in `dashboard/src/opening.ts`, from [Paystack's own](https://paystack.com/docs/api/). In every other country no account can be added yet, and the page says so.
- **A share of sales has no currency.** A fixed amount of each sale has one, so a plan with it suits only shops with an account in that currency.
- **In Ghana a business sees and pays cedis**, worked out from the plan's price (the owner's decision, 28 December 2026). Paystack takes dollars only for businesses in Kenya and Nigeria, and the Bank of Ghana [forbids pricing in foreign currency](https://www.bog.gov.gh/notice/prohibition-of-pricing-and-payment-for-goods-and-services-in-foreign-currency/) there. No lawyer has looked at this yet. The countries are `OWN_MONEY` in `backend/src/plans/local.ts`.
- **The platform's owner types the rate** under Plans, one for all plans. It counts at once for what businesses see, and for each month charged after it. A charge keeps the rate it was made with. Amounts are rounded to whole cedis. Nothing reads a rate by itself yet, so the owner has to keep it current.
- **Without a rate** a plan with a monthly price isn't offered in Ghana, can't be chosen there, and nobody there is charged (`plan_without_price` in the log). The same for a plan with a fixed amount of each sale in another currency.
