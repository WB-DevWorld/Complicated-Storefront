# What we reuse, and what we don't

Looked at on 24 December 2026: Medusa's [D2C starter](https://github.com/medusajs/dtc-starter) at `831d6da` and [B2B starter](https://github.com/medusajs/b2b-starter-medusa) at `e7358f1` (both MIT), CETECH Medusa at `6a3b246`, and Matlao's shop. This is a reading of their code. Only CETECH Medusa was run.

| Part | From | Choice |
|---|---|---|
| Prices, baskets, orders, tax, payment | Medusa's store API | Used as it is. The shop never works out a price or a total. |
| Quantity prices | Medusa's own `min_quantity` prices | Used as they are. |
| The amount check, Paystack, paid-without-order alarm | CETECH Medusa | Used as they are. |
| Structured data and a Markdown page for each product | D2C starter, `lib/util` | Not used. The structured data in `src/seo/structured.tsx` is our own, for many shops, countries and languages. There is no Markdown page for a product: [why](SEARCH-AND-AI.md#what-we-learned-from-others-and-what-we-left-out). |
| Order by assistants (`lib/ucp`) | D2C starter | Later. It opens a second way to buy, which needs its own security review first. |
| Sorting by price | D2C starter | Not used. It sorts only the first 100 products. `src/lib/catalogue.ts` covers the whole shop. |
| Page structure and styling | D2C starter | Not used. It is built for one shop and one address, and its forms need scripts. Ours work without them. |
| Table to add many sizes at once | B2B starter, `bulk-table-quantity` | The idea, built as a plain form (PRs 24 and 32). |
| Companies, spending limits, quotes, approvals | B2B starter's backend modules | After launch, and in CETECH Medusa, whose team owns it. The starter is on Medusa 2.8.4 and CETECH on 2.24.0, so they can't be copied unchanged. |
| Offline page and service worker | Matlao's web app | Meant as a starting point. The worker that was built, `src/pwa/worker.ts`, is written for many shops, each under its own path (PR 17). |
| Sign-in | AccessLobby's node kit | Copied into `src/auth` by the sign-in work, with this shop's cookie path. |
