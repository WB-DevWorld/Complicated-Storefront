# Areas of the code, and which system owns which fact

Several people build this app at the same time. Each area has one owner. To change another area, ask its owner, or make the change small and say so in the pull request.

## Areas

| Area | Files | It gives the others |
|---|---|---|
| Foundation and commerce | `src/proxy.ts`, `src/lib/`, what the forms of the basket and the checkout do (every `route.ts` there), the order, waiting and payment pages, `healthz`, `src/settings/` as a whole, `src/text/commerce.ts`, `next.config.ts`, CI, `tests/web/` | `where()` for a page's shop, country and language; `medusa.ts` for every call to Medusa; `money()` |
| Catalogue and design | the country `layout.tsx`, home, products, categories, collections, search, `choose`, `src/components/`, `src/text/catalogue.ts`, `src/settings/brand.ts` | Components and styles for every page. Each design in `src/components/designs/` has its own builder ([how designs work](DESIGNS.md)) |
| Facts for pages, and themes | `src/commerce/`, `src/themes/contract.ts`, `src/themes/registry.ts`, `src/themes/settings.ts`, `src/components/frame.tsx`, `tests/unit/themes.test.ts`. Each theme in `src/themes/` has its own builder ([how](THEMES.md)) | `frameFacts()` for the header, menus and footer, `homeFacts()` for the home page, `productFacts()` for the product page, `listFacts()` for every page with a list of products, `cardsOf()` for the cards of products, `basketFacts()` for the basket, `addressFacts()`, `deliveryFacts()` and `paymentFacts()` for the checkout, and the contract a theme follows |
| Search engines and AI search | `src/seo/`, `sitemap`, robots, `llms.txt`, `src/settings/seo.ts` | One metadata function for each kind of page, and structured data as components |
| Phones, speed and pictures | `src/media/`, `src/pwa/`, `install` (the manifest), the service worker, the offline page, `src/settings/media.ts` | `<Picture>`, which every picture goes through |
| Sign-in and accounts | `src/auth/`, the account pages, `src/text/account.ts`, `src/settings/auth.ts` | Who is signed in, and what they may see |
| Delivery choices | `src/lib/delivery.ts`, `regions.ts`, `sold-by.ts`, `src/components/region.tsx` | Which of Medusa's choices a basket gets, how delivery may be paid, the list of regions |
| Selling abroad | `src/lib/abroad.ts`, `src/settings/abroad.ts`, the page `checkout/amount` ([how it works](SELLING-ABROAD.md)) | `waysToPay()`: the ways to pay a basket in its country and currency. `toldAbroad()`: what a customer abroad must know before paying |
| Discounts | `src/lib/discount.ts`, `basket/code/`, `Off` and `Code` in `src/components/checkout.tsx` | The discount line and the code box. Medusa owns the promotions and every amount |
| Baskets and orders again | `src/lib/shared-basket.ts`, `src/components/basket/share.tsx`, `basket/shared`, `src/components/again.tsx`, `src/components/catalogue/today.ts`, `src/lib/returns.ts`, `src/components/returns.tsx`, `src/text/again.ts` ([how it works](BASKETS-AND-ORDERS-AGAIN.md)) | `today()`: a list of goods from another day or person, as it can be ordered now |
| Customer support | `src/lib/help.ts`, `src/lib/requests.ts`, `src/components/help.tsx`, `src/settings/support.ts`, `src/text/help.ts`, `help/`, `dashboard/src/requests.ts` ([how it works](CUSTOMER-SUPPORT.md)) | The help page and its form. `questionsOf()`: every question the shop's own texts answer. `begin()`: puts anything a customer asks into the dashboard's list |
| What customers ask for that a shop doesn't have | `src/lib/wanted.ts`, `src/lib/back.ts`, `src/components/wanted.tsx`, `src/text/wanted.ts`, `wanted/`, `dashboard/src/wants.ts` ([how it works](ASKED-FOR.md)) | `<WhenBack>` for a design's product page: the button for a sold-out product. Buying is ERPNext's |
| Referrals | `src/lib/referral.ts`, `src/settings/referrals.ts` ([how it works](REFERRALS.md)) | `referralMarks()`: which link brought this customer |
| Campaigns | `src/lib/campaign.ts`, `src/settings/campaigns.ts` ([how it works](CAMPAIGNS.md)) | `marksOf()`: the campaign and the referral link, for the basket |
| Asking for a price | `src/lib/quotes.ts`, `src/components/quote.tsx`, `src/components/catalogue/ask-price.tsx`, `quote`, `src/text/quote.ts` ([how it works](BUYING-AS-A-BUSINESS.md#asking-for-a-price)) | `quoteLink()`: the way to the form for a list of goods |
| The business on an order | `src/lib/buyer.ts`, `src/text/buyer.ts` ([how it works](BUYING-AS-A-BUSINESS.md#the-business-on-an-order)) | `buyerOf()`: the business a basket or order names, `buyerNote()`: what a basket keeps |
| Mobile Money sent by hand | `src/lib/momo.ts`, `src/components/momo.tsx`, `src/text/momo.ts`, the page `order/[link]/pay` ([how it works](MOBILE-MONEY-BY-HAND.md)) | `unpaidMomo()` and `stateOf()`: whether such an order is paid |
| Order emails | `src/order-email/`, `src/settings/order-email.ts`, `src/app/s/[storefront]/order-placed/` | The email about a new order and the one that it is ready to collect, until Medusa sends its own |
| Following an order | `src/lib/order-link.ts`, the page `order/[link]` | `orderLink()`: the private address of one order |
| Reviews | `src/lib/reviews.ts`, `src/components/reviews/`, `src/auth/bought.ts`, `products/[handle]/review`, `src/settings/reviews.ts`, `src/text/reviews.ts`, `dashboard/src/reviews.ts` | `<Stars>` and `ratingOf()` |
| Newsletter | `src/newsletter/`, the newsletter page, `src/settings/newsletter.ts`, `src/text/newsletter.ts`, `deploy/newsletter/` ([how it works](NEWSLETTER.md)) | The sign-up band, hidden until the list software is set. The list software's own hosting |
| Measuring | `src/measure/`, `src/settings/measure.ts`, `dashboard/src/totals.ts`, `backend/src/measuring/` ([how it works](MEASURING.md)) | `countBasket()` and the other counts. One line in a page or form, which can't break it |
| Job lists | `src/commerce/job-amounts.ts`, `src/commerce/job-list.ts`, `src/components/jobs.tsx`, `styles/jobs.css`, the `jobs` page, `src/settings/jobs.ts`, `src/text/jobs.ts` ([how it works](JOB-LISTS.md)) | `cheapest()`: the cheapest packs that are enough |
| Visitor statistics | `src/visitors/`, `src/settings/visitors.ts`, the `visits` address ([how it works](VISITORS.md)) | `<CountViews>`, already in every country's pages. Umami itself is in the repository Monitoring-Stack |
| Hosting and releases | `Dockerfile`, `.dockerignore`, `deploy/`, `edge/`, `config/cetech-staging.json`, image and release workflows (not `checks.yml`, whose name must stay "Checks"), `docs/runbooks/` | A staging and a live address, health checks, and a way back to the last version |
| Copies elsewhere, and recovery | `recovery/`, `.github/workflows/copies.yml`, `.github/workflows/servers.yml` ([how it works](../operations/RECOVERY.md)) | The image that sends locked copies of a database to a second provider, and brings them back. A rented server and the copies' bucket, described in code. Off: it is on no server, and nothing was rented with it |
| Pages, articles and topics | `src/lib/articles.ts`, `src/lib/pages.ts`, `src/components/articles.tsx`, `chosen-products.tsx`, `parts.tsx` beside it, `styles/articles.css`, `styles/content.css`, the `articles` and `pages` pages; `articles.ts`, `pages.ts`, `topics.ts`, `texts.ts` and `writing.ts` in `dashboard/src/` | `articlesOf()`, `pagesOf()` and `topicsOf()`, the only way to ask what customers may see now |
| Brands' own domains | `dashboard/src/domains.ts`, `domain-steps.ts`, `hosts.ts`, `proof.ts`, `cloudflare.ts` beside it, `dashboard/src/components/domain.tsx` ([how it works](DOMAINS.md)) | `withDomains()` in `dashboard/src/record.ts`, the only place where a domain reaches a shop's record |
| A brand's own orders | `dashboard/src/orders.ts`, `dashboard/src/components/orders.tsx` ([how it works](BRAND-ORDERS.md)) | Orders, customers and products of one shop for its own staff, only to read |
| The back end | `backend/`, `.github/workflows/backend.yml`, `dashboard/src/part.ts`, `service.ts`, `partners.ts`, `profit.ts` and `goods.ts` ([its areas and rules](BACK-END.md)) | `askBackend()` in `dashboard/src/backend.ts`, `partOf()` in `part.ts` for a part it keeps instead of the dashboard. Off: it is on no server |
| Offers of outside businesses | `backend/src/catalogue/`, `backend/migrations/catalogue/` ([how it works](OFFERS.md)) | `Offers` and `offerChanged` from its `index.ts` |
| Sellers in a store | `backend/src/sellers/` ([how it works](SELLERS.md)) | `Ratings.of()` and the event `ratingChanged`: [what buyers say](DISPUTES-AND-RATINGS.md). How much a new seller may do, and what its people may, stands in the registry |
| Operator dashboard | `dashboard/`, a separate app with its own packages, checks and sign-in; `src/lib/published.ts`, `src/instrumentation.ts`, `src/settings/content.ts` | Shop settings in the shape `src/settings/` defines. The shop never needs the dashboard to be up |

## Rules between areas

1. In the shop, only `src/lib/medusa.ts` talks to Medusa. In the dashboard, `dashboard/src/orders.ts` reads with the admin key, and `dashboard/src/medusa.ts` asks with a shop's own public key what a customer could see there. In the back end, `sales` and `stock` read, and only `engine` writes. Need another call? Ask for it, or add it there in a small pull request of its own.
2. A new setting goes in your own file in `src/settings/`. A new word goes in your own file in `src/text/`, in English and French.
3. A new shop-wide address is one line in `src/lib/resolve.ts`. A new page under a country needs nothing there.
4. Basket, checkout, order, account and payment pages are never cached: not by a service worker, a CDN or Next.js.
5. Every form works without scripts, and posts to a `route.ts` that answers with a redirect built from `w.url`.
6. A page builds links from `path` and redirects from `url`. Never use the Host header.
7. Medusa's `variants.prices` also holds prices that aren't public. It stays on the server: use `quantitySteps()`.
8. No shop's name, address or colour in `src/`. A test checks this.
9. Branch from `main`, keep pull requests small, and merge only when the checks are green.

## Which system owns which fact

| Fact | Owner | Copies it | This app |
|---|---|---|---|
| Items, and which company sells them | ERPNext | Medusa, through the Bridge | Shows it |
| Names, descriptions, pictures, specifications, categories, search text | PIM | Medusa, through the Bridge | Shows them. The wording around them is ours |
| Whether a product may be sold here | PIM (sales surface), then a person who publishes in Medusa | Medusa | May hide a product. Can never make one sellable |
| Prices, quantity prices, tax rates | ERPNext | Medusa, through the Bridge | Shows Medusa's. Never works one out |
| Stock on hand | ERPNext | Medusa, within about a minute | Shows Medusa's, also in the dashboard. Medusa decides again at checkout |
| Basket, delivery choice, checkout, payment, the placed order | Medusa | ERPNext, as a draft Sales Order | Holds only the number of the basket, in a signed cookie. The dashboard shows a brand its own orders and keeps no copy |
| Delivery prices | Medusa today, Delivery HQ later | | Shows what Medusa offers |
| Accounts, invoices, refunds in the books | ERPNext | | Nothing |
| Who a person is | AccessLobby | | Keeps a session |
| A customer's orders and addresses | Medusa | | Shows them to the signed-in person, and in the dashboard to the staff of the shop where the order was made. No copy |
| A shop's address, look, countries and page wording | This app | | Owns it |
| Customers' reviews | The operator dashboard | The shop's memory | Shows the approved ones |
| Who gets the newsletter | Our list software (listmonk) | | Asks people to confirm. Keeps no address |
| How many visits, baskets and orders the shop saw in a day | The operator dashboard | | Counts them. Paid and refunded are Medusa's and ERPNext's |
| Which referral link brought an order | The order in Medusa | | Writes it on the basket. Knows no rate and no reward |
| Which campaign brought an order | The order in Medusa | | Writes it on the basket. Knows no cost and no profit |
| Exchange rates for "about" amounts | The rate source in the shop's record | | Never used for a payment |
