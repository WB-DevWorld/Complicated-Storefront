# Data and interfaces

The exact names: what is stored, where, and how the parts talk. **VERIFIED** against the code on 24 December 2026 at `8b85838`. The code is the truth, so each table names its file. How the parts work together is in [the architecture](ARCHITECTURE.md).

## What is stored, and where

| Data | Where | How long |
|---|---|---|
| Shop records | `config/` in git, or published from the dashboard's database | Until changed |
| Words, pictures, pages, staff, versions | The dashboard's Postgres | Until deleted; every version is kept |
| Basket, order, payment reference | A signed cookie in the browser holds the number only | 30 days |
| An address with a wrong box, to give it back to the person who typed it | An encrypted cookie in their own browser (`src/lib/typed.ts`), gone once the address is right | 10 minutes |
| A request to return goods that didn't go out | An encrypted cookie in the browser of whoever typed it (`src/lib/returns.ts`), gone once it is sent | 15 minutes |
| A message to the shop that didn't go out | An encrypted cookie, `sf_<shop>_help`, in the browser of whoever typed it (`src/lib/help.ts`), gone once it is sent | 15 minutes |
| A request for a missing product that didn't go out | An encrypted cookie, `sf_<shop>_want` (`src/lib/wanted.ts`), gone once it is sent | 15 minutes |
| Sign-in | An encrypted cookie | About 15 minutes |
| Saved, compared and looked-at products | The browser's own storage | Until the customer clears it |
| Products and lists | The shop's memory | Seconds to an hour |
| A trade request that could not be sent | The shop's memory, for that person only | 15 minutes at most |
| Totals of visits and orders, and which baskets took which step (off) | The shop's memory. The totals then go to the dashboard | Seconds, until sent. Baskets: until 20,000 newer ones |
| Newsletter addresses | Our list software. Before confirming, only encrypted in the link of one email | Until the person stops, or staff remove them |
| Orders, addresses, customers | Medusa. Never here | Medusa's rules |

The shop has no database.

## The shop record

`storefrontSchema` in `src/lib/config.ts`, with one file for each area in `src/settings/`.

| Part | Holds | File |
|---|---|---|
| `id`, `name` | Short name, and the name customers see | `src/lib/config.ts` |
| `publicOrigin`, `publicPath`, `hosts` | The public address, and the host names that bring requests | same |
| `formerHosts`, `closed` | [Earlier domains](PUBLISHED-SETTINGS.md#earlier-domains), and [closing a shop](PUBLISHED-SETTINGS.md#closing-a-shop). Neither when left out | same |
| `keys` | [Locked keys](PUBLISHED-SETTINGS.md#keys-that-staff-type-in-the-dashboard) from the dashboard, by name | same, and `src/lib/vault.ts` |
| `edgeKeyEnv` | Name of the variable with the edge key | same |
| `medusa` | `urlEnv`, `publishableKeyEnv`, `customerKeyEnv`: names of variables. `salesChannelId`, `shipsFrom` | same |
| `defaultLanguage`, `languages`, `countryLanguages` | Languages, and which a country gets | same |
| `priceCountry`, `checkoutCountries`, `excludedCountries` | Whose prices the rest of the world sees, who may pay, who gets no shop. A country without prices of its own or borrowed ones is told where the shop sells (the `checkoutCountries` that have a region in Medusa), with a link there. The country chooser puts these countries first too, names the visitor's own only when it is one of them, and keeps every other version one press below; this ends by itself once a region or a `priceCountry` with prices covers it | same |
| `abroad` | The countries abroad that somebody has decided about: who pays import duty, and what an order's goods may be worth. A country abroad that isn't here can't pay. Only the server's file sets it | `src/settings/abroad.ts`, see [SELLING-ABROAD.md](SELLING-ABROAD.md) |
| `payments` | Medusa's provider, its label in each language of the shop, the hosts of its payment page. `currencies` it takes, and the currency it is really `chargedIn`: [only the server's file](SELLING-ABROAD.md#the-settings) sets these two | same |
| `tryCheckout` | For a test shop with no way to pay: basket and checkout open all the same, and the last step says that nobody can pay. Off by default; only the server's file sets it | same |
| `marketplace` | Several businesses sell here, each with its own deliveries ([what changes](BUYING-FROM-SEVERAL-SELLERS.md)). Off by default. Set when a business opens a marketplace, by the platform owner, or in the server's file | same |
| `delivery` | `ways`: the fee with the order (`order`), the rider directly (`rider`), or both; at least one. `riderRegions`: where the rider may be paid. `mixedBy`: whose choices a basket of several sellers gets. `days`: the days on which orders are delivered, said beside the choices. `closed`: dates without delivery. `fromMedusa`: whether Medusa's own words and extra days count, off. Only the server's file sets these four | same, see [DELIVERY-CHOICES.md](DELIVERY-CHOICES.md) |
| `ratesUrl`, `redirects`, `earlierShop` | Rates for "about" amounts, moved addresses, an older shop | same |
| `tradeRequests` | Names of the variables for where a business's request for trade prices goes | same |
| `reviews` | Whether customers may review what they bought. Off when left out | same |
| `measure` | Whether the way from a visit to an order is counted. Off when left out | same, and `src/settings/measure.ts` for what is sent |
| `shareBasket` | Whether a basket has a link for somebody else ([how](BASKETS-AND-ORDERS-AGAIN.md)). Off when left out | same |
| `buyAgain` | Whether an order's page has a button that puts its goods in the basket ([how](BASKETS-AND-ORDERS-AGAIN.md#buying-an-order-again)). Off when left out | same |
| `returnRequests` | Whether an order's page has a form that asks staff, by email, to take goods back ([how](BASKETS-AND-ORDERS-AGAIN.md#asking-to-return-something)). Off when left out, and without `orderEmails` or `brand.email` | same |
| `support` | The shop's [help page](CUSTOMER-SUPPORT.md): `answerHours`, within how many hours staff answer; `list`, whether messages are kept in the dashboard; `wanted`, whether customers can [ask for what the shop doesn't have](ASKED-FOR.md). No page when left out. The form also needs `orderEmails` and `brand.email` | `src/settings/support.ts` |
| `quoteRequests` | Whether the basket, the quick order and product pages lead to a form that asks staff, by email, for a price ([how](BUYING-AS-A-BUSINESS.md#asking-for-a-price)). Off when left out, and without `orderEmails` or `brand.email` | same |
| `buyerDetails` | Whether the checkout takes the name and tax number of the business an order is for, as `metadata.cetech_buyer` on the order ([how](BUYING-AS-A-BUSINESS.md#the-business-on-an-order)). Off when left out | same |
| `keepOrders` | Whether a guest's order page offers an account with the order in it ([how](SIGN-IN.md#a-guests-order-in-a-later-account)). Off by default; only the server's file sets it | same |
| `findOrders` | Whether a guest can find an order again by its number and phone ([how](SIGN-IN.md#finding-a-guests-order-again)). Off by default; only the server's file sets it | same |
| `referrals` | `days`: how long after opening a referral link an order still says so ([how](REFERRALS.md)). Off when left out | `src/settings/referrals.ts` |
| `campaigns` | `days`: how long after opening a campaign link an order still says which one ([how](CAMPAIGNS.md)). Off when left out; only the server's file sets it | `src/settings/campaigns.ts` |
| `visitors` | `urlEnv`: name of the variable with Umami's address. The number Umami gave this shop. Off when left out | `src/settings/visitors.ts` |
| `newsletter` | `urlEnv`, `keyEnv`: names of variables. The number of this shop's list, the sender, emails a day | `src/settings/newsletter.ts` |
| `jobs` | [Job lists](JOB-LISTS.md), such as painting a room: what to ask, what it takes, which products do it. None when left out; only the server's file sets it | `src/settings/jobs.ts` |
| `signals` | [Trust and service](TRUST-AND-SERVICE.md): sold, viewing, customers, Google, same-day delivery, the store, payment marks | `src/settings/signals.ts` |
| `brand` | Design, colours, fonts, logo, icons, contact, and whether the shop says basket or cart. A logo is a picture from the dashboard, a web address, or a small SVG in the record itself (`data:image/svg+xml;base64,…`), which the shop serves at `/icons/logo.svg` | `src/settings/brand.ts` |
| `content` | Notice, menu, footer, front page, pages, articles (200 at most), topics | `src/settings/content.ts` |
| `content.menus` | [The menus staff arrange](PUBLISHED-SETTINGS.md#menus). None: each design shows the categories and the links of `menu` and `footer` | `src/settings/menus.ts` |
| `seo` | Countries offered to search, texts, return rule, IndexNow key | `src/settings/seo.ts` |
| `search` | `synonyms`: groups of words that mean the same in the shop's own search ([how](SHOP-SEARCH.md)) | `src/settings/search.ts` |
| `media` | Sites whose pictures may be resized, offline switch | `src/settings/media.ts` |
| `signIn` | AccessLobby's addresses and this shop's client id | `src/settings/auth.ts` |
| `access` | [Customers of other shops](CUSTOMERS-ACROSS-SHOPS.md): being found, shared sign-in, what they may do. No rules when left out | `src/settings/access.ts` |

A record that breaks a rule stops the start (from a file) or is refused alone (from the dashboard).

## Cookies

`<shop>` is the record's `id`. Each is for one shop only and limited to its path.

| Name | Holds | Protection | File |
|---|---|---|---|
| `sf_<shop>_cart_<country>` | The basket's number | Signed, HttpOnly, SameSite=Lax, Secure on https | `src/lib/session.ts` |
| `sf_<shop>_order_<country>` | The last order's number | same | same |
| `sf_<shop>_pay` | Country, language and basket that went to payment | same | same |
| `__Secure-sf_<shop>_signin`, `…_signin-flow` | The session, and a sign-in that is under way | Encrypted by AccessLobby's kit, HttpOnly | `src/auth/service.ts` |
| `sf_<shop>_place`, `sf_<shop>_who` | Where to return to; whether this browser has signed in before | HttpOnly, SameSite=Lax | same |
| `sf_<shop>_typed_<country>`, `sf_<shop>_return` | What somebody typed in an address with a wrong box, for 10 minutes, or in a request to return goods that didn't go out, for 15. A note with no room is left out | Encrypted, HttpOnly, SameSite=Lax, Secure on https | `src/lib/typed.ts`, `src/lib/returns.ts` |
| `sf_<shop>_countries` | That this browser opened the list of countries, so the shop's address shows the list again. For 30 days, and only in a shop that opens in one country | HttpOnly, SameSite=Lax, Secure on https | `src/proxy.ts` |
| `sf_<shop>_began` | When a sign-in began and whether a password was asked for; 30 minutes. Only in a shop with `access` | Signed, HttpOnly, SameSite=Lax | same |
| `sf_<shop>_door` | That this person signed in at this shop itself; 30 days. Only in a shop with `access` | same | same |
| `sf_<shop>_ref` | The code of the last referral link and when it was opened, for as many days as the shop says. Only in a shop with `referrals` | Signed, HttpOnly, SameSite=Lax, Secure on https | `src/lib/referral.ts` |
| `sf_<shop>_from` | Source, medium and name of the last campaign link and when it was opened, for as many days as the shop says. Only in a shop with `campaigns` | Signed, HttpOnly, SameSite=Lax, Secure on https | `src/lib/campaign.ts` |
| `sf_<shop>_preview` | A pass for a draft, until its link ends | Signed, HttpOnly, SameSite=Lax | `src/lib/preview.ts` |

The signature of the first three covers the shop, the purpose and the country, so a cookie can't be moved. Changing `SESSION_SECRET` empties every basket, changes every picture's address and ends every private order link.

## The dashboard's tables

Payload makes the tables from the definitions in `dashboard/src/`. Changes are migrations in `dashboard/src/migrations/`.

```mermaid
erDiagram
  STAFF }o--o{ SHOPS : "has roles in"
  SHOPS ||--o{ PAGES : has
  SHOPS ||--o{ PICTURES : has
  PICTURES }o--|| PICTURE_FILES : "drawn from, by fingerprint"
  SHOPS ||--o{ SHOP_VERSIONS : "every save"
  PAGES ||--o{ PAGE_VERSIONS : "every save"
  SHOPS ||--o{ REVIEWS : has
```

| Collection | Holds | File |
|---|---|---|
| `shops` | Everything in a record, grouped as staff see it | `dashboard/src/shops.ts` |
| `pages` | A shop's own pages, in each language | `dashboard/src/pages.ts` |
| `menus` | A shop's own menus: place, kind of screen, and the links as one list of up to three levels | `dashboard/src/menus.ts` |
| `articles` | A shop's articles, in each language, with the time from which customers see them | `dashboard/src/articles.ts` |
| `topics` | What a shop's articles are about. No draft: a change shows at once | `dashboard/src/topics.ts` |
| `pictures`, `picture-files` | Title and shop; and the file, once for each fingerprint | `dashboard/src/pictures.ts` |
| `reviews` | Stars, words, the name the customer chose, the decision and the shop's answer, and two fingerprints that stop a second review | `dashboard/src/reviews.ts` |
| `requests`, `request-messages` | [What customers ask](CUSTOMER-SUPPORT.md#the-list-in-the-dashboard), with their name and contacts, and the answers and notes. Closed to the ordinary API: only the page and its own addresses give them | `dashboard/src/requests.ts` |
| `wants` | [What customers ask for that a shop doesn't have](ASKED-FOR.md), one line for each thing, without names. The number of ERPNext's Material Request, typed by staff or [sent back by ERPNext](ASKED-FOR.md#sent-to-erpnext-by-itself). Closed to the ordinary API | `dashboard/src/wants.ts` |
| `want-lines` | What ERPNext has of each wish: its reference, the numbers it took last, how far it is, and why it refused one. No names. Closed to the ordinary API | `dashboard/src/want-lines.ts` |
| `ready-answers` | Answers a shop gives often | same |
| `total-rows`, `total-batches` | [Day totals](MEASURING.md): a number for each shop, day, country and name; and the batches that were added. Closed to everybody but the page that shows them. [The back end](BACK-END.md#how-the-day-totals-move) keeps them instead once it is switched on | `dashboard/src/totals.ts` |
| `shop-accounts` | [Requests to AccessLobby](SIGN-IN.md#asking-for-accounts-of-a-new-shop) for customer accounts of a new shop: what was asked and where it stands. Nothing about a customer | `dashboard/src/shop-accounts.ts` |
| `shop-access` | A shop's [rules for customers of other shops](CUSTOMERS-ACROSS-SHOPS.md), one line for each shop | `dashboard/src/visiting.ts` |
| `referrers` | A shop's [referral partners](REFERRALS.md): code, name, email, last day. No reward and no order | `dashboard/src/referrers.ts` |
| `staff` | Name, AccessLobby number, shops and roles | `dashboard/src/staff.ts` |

## Addresses of the shop

`src/lib/resolve.ts` lists those of the whole shop. Below them, `src/app/s/` has a folder for each. All start with the shop's path, such as `/intl`.

| Address | What |
|---|---|
| `/` | Choose a country. With exactly one country in `checkoutCountries`, a person who opens this address is sent straight there, at every visit until they have opened the list themselves. Programs such as search engines get the list, and so does somebody whom the website in front puts in another country |
| `/countries` | The same list, in a shop that opens in one country. Search engines are told that its address is `/` |
| `/<country>/<language>` | Front page |
| `…/products`, `…/products/<handle>` | List, product. `/quick` is the small window |
| `…/products/<handle>/review`, `…/review/save` | A buyer writes, changes or deletes a review |
| `…/categories`, `…/categories/<handle>`, `…/categories/<handle>/<brand>`, `…/collections/<handle>`, `…/brands`, `…/brands/<handle>` | Lists |
| `…/prices`, `…/prices/<category>`, `…/prices/<category>/<brand or size>`, `…/prices/brands/<brand>` | Price lists, made from today's prices. Only those with enough products exist |
| `…/search`, `…/search/suggest`, `…/search/brief` | Search, and its help while typing |
| `…/quick-order`, `…/saved`, `…/compare` | Many products at once, and the browser's own lists |
| `…/quick-order/add` | Takes a pasted list, with what the customer chose for each line that could mean several products, to the basket's own form. Plain lists such as "2x white paint 4L" are read in `src/components/catalogue/said.ts`; what isn't certain is asked, never guessed |
| `…/jobs/<name>` | A [job list](JOB-LISTS.md). The sizes and what was chosen are in the address. 404 unless the shop's record has that job |
| `…/basket`, `…/basket/add`, `…/basket/update`, `…/basket/count` | Basket |
| `…/basket/shared?p=<goods>` | Goods somebody else picked, as `<variant without "variant_">.<quantity>`, joined by `-`. Changes nothing; its form goes to `basket/add`. 404 while `shareBasket` is off |
| `…/checkout`, `…/checkout/save-address`, `…/checkout/delivery`, `…/checkout/save-delivery`, `…/checkout/pay`, `…/checkout/start`, `…/checkout/amount` | Checkout. `start` goes to the payment page, or first to `amount` when the card is charged in another currency than the basket's |
| `/payment/return`, `/payment/checking`, `…/waiting`, `…/order` | After payment |
| `…/order/<link>` | One order, for whoever has its private link ([how](ORDER-EMAILS.md#the-private-link)) |
| `…/order/find`, with `/open` | The form that finds a guest's order, and where it goes. 404 while `findOrders` is off |
| `…/order/keep` | Puts a guest's order in the signed-in person's account. 404 while `keepOrders` is off |
| `…/order/<link>/pay`, with `/sent` and `/longer` | Mobile Money sent by hand: how to pay and where it stands, the proof, more time ([how](MOBILE-MONEY-BY-HAND.md)) |
| `…/order/<link>/return`, `…/account/orders/<id>/return`, each with `/send` | The form for a return, and where it goes. 404 while `returnRequests` is off |
| `…/help`, `…/help/send` | The [help page](CUSTOMER-SUPPORT.md), and where its form goes. `?product=<handle>` and `?o=<locked order number>` say what it is about. 404 while `support` is left out |
| `…/wanted`, `…/wanted/send` | [Asking for what the shop doesn't have](ASKED-FOR.md), and where its form goes. `?product=<handle>&v=<variant>`, `?missing=version` and `?what=<words>` say what it is about. 404 while `support.wanted` is off |
| `…/help/talk/<link>`, with `/write` and `/rate` | One customer's conversation, for whoever has its locked link. 404 without `support.list` |
| `…/quote?p=<goods>`, `…/quote/send` | The form that asks for a price, with goods written as for `basket/shared`, and where it goes. 404 while `quoteRequests` is off |
| `…/account` and below, `/account/sign-in`, `/account/callback`, `/account/sign-out`, `/account/signed-out` | Accounts |
| `…/account/trade` | A business asks for trade prices |
| `…/sell-with-us` | [A business asks to join](ASKING-TO-JOIN.md). 404 unless the platform’s owner has it on for this shop |
| `…/account/join`, `…/account/leave` | A customer of another shop starts or stops using their account here |
| `…/shops` | Other shops that chose to be found. 404 where the shop shows none |
| `…/shops/search`, `…/shops/offers` | [One search over all of them](SEARCH-ALL-STORES.md), and what each asks for the same product. 404 while it is off |
| `…/sellers/<handle>` | [One seller](SEARCH-ALL-STORES.md#a-sellers-page) and its goods, in a shop with several. 404 in every other |
| `…/pages/<name>` | Pages written by staff |
| `…/articles`, `…/articles/<name>` | Articles written by staff, newest first, 12 on a page (`?page=`). One whose time has not come, or is over, answers 404. An earlier name leads to the new one |
| `…/articles/topics/<name>` | The articles about one topic |
| `…/articles/feed.xml` | The newest articles for feed readers (RSS), in this language |
| `…/newsletter`, `…/newsletter/join`, `…/newsletter/confirm` | Signing up for the newsletter |
| `/robots.txt`, `/sitemap.xml`, `/sitemaps/<name>`, `/llms.txt`, `/indexnow.txt` | For search engines |
| `/manifest.webmanifest`, `/sw.js`, `/offline`, `/icons/<file>` | The installed app |
| `/media/<width>/<signature>/<source>/<name>` | Resized pictures |
| `/vitals` | Receives speed reports |
| `<country>/<language>/viewing` | An open product page says that it is open, and learns [how many are](TRUST-AND-SERVICE.md#how-viewing-is-counted) |
| `/visits` | Receives page views for the [visitor statistics](VISITORS.md). 404 while they are off |
| `/healthz` (no shop's path) | 200 with the release and where settings came from, or 503 |
| `/healthz/shops` (no shop's path) | [How each shop is](PUBLISHED-SETTINGS.md#how-each-shop-is), for monitoring with `SETTINGS_KEY`. 404 for everybody else |

Every address that changes something takes a form (POST), only from the shop's own pages, and answers with a redirect.

## Calls to Medusa

In the shop, only `src/lib/medusa.ts` makes them, to Medusa's store API, with the shop's publishable key and 15 seconds of patience. Two kinds of failure are kept apart, because after a payment they mean different things: `Refused` (Medusa said no) and `NoAnswer` (nobody knows).

| For | Calls |
|---|---|
| Browsing | regions, products, categories, collections |
| Goods by their variants | which product each belongs to (`/store/product-variants`), then those products |
| Basket | make, read, add and change lines, address, email, look prices up again |
| Checkout | delivery choices, delivery, taxes, payment session, complete |
| Following an order by its link | the order by its id, without email, address or phone |
| Delivery on the product page | delivery choices again, for one empty basket the shop makes for each country and keeps while it runs (`src/lib/delivery-ahead.ts`). Medusa answers only for a basket. Kept 5 minutes; after a fault it asks again a minute later |
| Delivery in the basket | delivery choices for the customer's own basket and the facts of its products, asked on each view and never kept ([the rules](DELIVERY-CHOICES.md#before-the-checkout)). The page waits a second at most, then shows none |
| Accounts | `/auth/customer/shop` with a signed note that lasts 60 seconds, then the customer's orders, addresses and prices |

The dashboard asks Medusa's **admin** API for a brand's [orders, products and stores](BRAND-ORDERS.md), only to read (`dashboard/src/orders.ts`).

**A product's description** is plain words or HTML. `src/components/catalogue/description.tsx` keeps the tags on the PIM's list (`h2` to `h4`, `p`, `br`, `strong`, `em`, `u`, `sub`, `sup`, lists, `blockquote`, `a`, whole tables, `img`) and drops all others, keeping their words. Links may go to `http`, `https`, `mailto` and `tel`; pictures only to `https`. The only style kept is `text-align`. In plain text, such as a description for search, `10<sup>6</sup>` becomes 10⁶, never 106. A tag the PIM adds later is dropped here until it is added to that file.

**Fields read from Medusa's metadata**, written there by the Bridge or the other teams:

| Field | Meaning |
|---|---|
| `cetech_brand`, `cetech_specifications` | Brand; list of group, name, value, unit. A value that is `true` or `false` is printed as yes or no in the page's language, and stays `true` or `false` in a filter's address. Lines with the same name are printed as one (`specificationLines`). Which facts each kind of product needs: [product kinds](PRODUCT-KINDS.md) |
| `cetech_key_features`, `cetech_model`, `cetech_applications`, `cetech_questions`, `cetech_related`, `cetech_picture_words` | Short points by language, the maker's model, what it is for, questions with answers, codes of what goes with it, what each picture shows. Read already, **not sent yet** ([issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121)). `subtitle`, Medusa's own field, is the short text |
| `erpnext_item`, on a variant | The shop's own number, which staff and customers use on the phone. Pages, cards, quick view, quick order and the WhatsApp question print it (`shownCode`), without a `-WEB` at the end; a kind without it shows Medusa's `sku`, and no number at all when that is only the PIM's own count, such as `PIM-000016`. Search and quick order find both, and the variant's `barcode`, `ean` and `upc` (`numbersOf`), so somebody can type the number under the bars. Two products can share a number apart from `-WEB`: then quick order asks which one. Links and the data for search engines keep the `sku` |
| `cetech_unit`, `cetech_sale_ends`, on a variant | How it is sold, and when its lower price ends. Read already by the theme `atlas`, **not sent yet** |
| `cetech_delivery`, on a delivery choice | The region it is for, the hour to order by, the dates without delivery, and the time zone. Medusa's staging sends them, its production doesn't yet. Its [short names, French and extra days](DELIVERY-CHOICES.md#medusas-own-words-and-extra-days) are read only with `delivery.fromMedusa` |
| `cetech_local_texts`, `cetech_search` | Approved texts for a country; title and description for search. A row with `channels` is for those shops alone (**Send Each Shop's Own Words** in the Bridge, off): `ownWords` in `src/lib/medusa.ts` takes another shop's out as a product is read. `cetech_words_by_channel` repeats the same words, so we don't read it |
| `cetech_sellers`, `cetech_seller` | Who sells it, for each channel and currency; who sells this line of a basket |
| `cetech_handling` | Whether it may be sent abroad |
| `cetech_ready_to_collect`, on a parcel (fulfilment) of an order that is picked up | Staff set the goods aside and pressed "Ready to Collect" in ERPNext. Only then do the order's pages say "Ready to collect". A parcel somebody made by hand in Medusa has no such mark, and the pages say "Packed" (`readyToCollect` in `src/lib/delivery.ts`) |
| `cetech_collect_by`, on the same parcel | The last day to come for it, as `2027-01-31`. The order's pages say it while the order is ready (`collectBy` in `src/lib/delivery.ts`). Medusa sends it only when all of `*fulfillments` is asked for: beside `fulfillment_status`, `fulfillments.metadata` alone comes back without it |
| `cetech_delivery_wish` | What the seller wants for the [delivery of this product](DELIVERY-CHOICES.md#a-product-that-is-not-delivered): `pick_up_only`, `not_delivered` or `ask_first`, as one word or for each sales channel; absent is the usual way. Agreed on CETECH-ERPNext issue 206. Read already, **not sent yet** |
| `cetech_units_in_pack` | Pieces in a pack |
| `cetech_wholesale_from`, on a variant | From how many pieces [wholesale begins](BUYING-AS-A-BUSINESS.md#where-wholesale-begins). The Bridge sends it behind a switch, off. The last step then comes without an end |
| `cetech_rate` | The day's rate, on the region |
| `cetech_charge`, in the `data` of a payment session | The exact amount, currency, rate and day of a payment that is charged in another currency than the basket's. Read already, **not agreed and not sent** ([the proposal](SELLING-ABROAD.md#the-amount-on-the-payment)) |
| `<prefix>_pictures` | Ready-made pictures; the prefix is `media.fieldPrefix` |

## A request for trade prices

`src/auth/trade-request.ts` sends one form to the Bridge's address on the ERPNext server: the only call of the shop that goes to neither Medusa, AccessLobby nor the dashboard, apart from pictures, exchange rates and the newsletter. Off for every real shop. The rules around it: [sign-in](SIGN-IN.md#asking-for-trade-prices).

## Calls to the list software

`src/newsletter/service.ts` sends the confirming email and adds a person to the shop's list, through listmonk's API. Off for every real shop. The rules around it: [newsletter](NEWSLETTER.md).

## Between shop and dashboard

| Call | Answer |
|---|---|
| `GET SETTINGS_URL/published` with the key | Published records, drafts and the dashboard's own address. Unchanged: 304 |
| `GET PREVIEW_ORIGIN/<shop id>/lists` with a preview pass, from the dashboard to the shop | Names of the shop's categories, collections and brands. With `?products=<words>`: products found by those words |
| `GET SETTINGS_URL/pictures/<fingerprint>` with the key | One picture, checked against its fingerprint |
| `GET SETTINGS_URL/reviews` with the key | The approved reviews. Unchanged: 304 |
| `POST SETTINGS_URL/reviews` with the key | Finds, saves or deletes one customer's own review. A saved one waits for staff |
| `POST SETTINGS_URL/totals` with the key | Adds a batch of [day totals](MEASURING.md#how-it-travels). 204 when it is kept, 400 when it can never fit |
| `GET SETTINGS_URL/sold` with the key | [Pieces sold](TRUST-AND-SERVICE.md#how-sold-is-counted) of each product, for the shops that show them |
| `POST SETTINGS_URL/all-stores/<turn, goods, done, search, compare, markets or seller>` with the key | [The search over all stores](SEARCH-ALL-STORES.md): which stores to read, their goods, and questions. `markets` and `seller`: which stores have several sellers, and who one is. Shapes in `src/settings/all-stores.ts`. 404 while it is off, 409 when another server reads that store |
| `POST SETTINGS_URL/order-parts/<look or return>` with the key | [An order seller by seller](BUYING-FROM-SEVERAL-SELLERS.md#the-orders-page), and a request to send goods back. Shapes in `src/settings/order-parts.ts`. 404 until `BACKEND_PARTS` names `parts`, 409 with the reason when it is refused, 502 when the back end doesn't answer |
| `POST SETTINGS_URL/joining` with the key | [A business asks to join](ASKING-TO-JOIN.md): what this shop takes now (`look`), or keep one request (`keep`). Shapes in `src/settings/joining.ts`. 404 until `BACKEND_PARTS` names `joining`, 429 when too many came |
| `POST SETTINGS_URL/requests` with the key | Begins a [customer's request](CUSTOMER-SUPPORT.md), shows it, adds to it, or takes an answer to email it |
| `GET SETTINGS_URL/requests` with the key | The answers that still have to go out by email, and in `awaited` what customers wait for, to be looked up in Medusa. With `do: "back"` the shop says that it is there again |
| `GET SETTINGS_URL/requests` with the key | The answers that still have to go out by email |

The rules around them: [published settings](PUBLISHED-SETTINGS.md).

## Between the Worker and the shop

The Worker (`edge/worker.mjs`) sets `x-edge-key` and `x-client-ip` itself, so nothing a visitor sends under those names reaches the shop. Settings: `SHOP_PATH`, `SHOP_HOST`, and the secret `EDGE_KEY`.

A brand's own domain has no Worker. Its requests come from our Cloudflare account with `x-platform-key`, which only the server's router reads to pick them out. The shop passes it on to no page. Who the visitor is: [whom a limit counts](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts).

## Settings of the servers

Values are typed on the server and never stored here. Examples: `.env.example` and `dashboard/.env.example`.

| Shop | What | Needed |
|---|---|---|
| `STOREFRONTS_FILE` | The file of shop records | Yes |
| `ASSET_ORIGIN` | The app's own address. Read when the app is **built** | Yes |
| `MEDUSA_URL`, `<SHOP>_MEDUSA_KEY` | Medusa's address, and each shop's publishable key | Yes |
| `SESSION_SECRET` | Signs cookies and picture addresses, and locks the private order links. The same on every copy | Yes |
| `<SHOP>_EDGE_KEY` | The website in front proves itself with it | When the record names it |
| `VAULT_KEY` | Opens the keys that come locked from the dashboard. At least 32 characters, the same on both servers | When a record brings locked keys |
| `<SHOP>_MAIL_PASSWORD`, `<SHOP>_NOTICE_KEY` | The password of the order emails' sender, and the secret of Medusa's notices | When a record from the dashboard names them |
| `<SHOP>_CUSTOMER_KEY` | Proves a signed-in customer to Medusa | When the record names it |
| The two names in `tradeRequests` | The ERPNext server's address, and a key that can only receive these requests | When the record names them |
| `NEWSLETTER_URL`, `NEWSLETTER_KEY` | The list software's address, and the shops' key to it | When the record names them |
| `VISITS_URL` | The address of the company's Umami | When the record names it |
| `SETTINGS_URL`, `SETTINGS_KEY`, `SETTINGS_COPY`, `SETTINGS_MAY_SELL`, `PREVIEW_ORIGIN` | The dashboard | No |
| `ADDRESS_FROM` | `router`: every request comes through a router that adds the caller to `x-forwarded-for`. Left out, a shop without an edge key has no limits ([why](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts)) | Set in `deploy/compose.yml` |
| `LIMITS_URL` | A Redis in which all copies of the shop [count visitors together](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts). Left out, each copy counts for itself | No. Needed with more than two copies |
| `ORDER_EMAIL_MARKS` | The folder of marks for [order emails](ORDER-EMAILS.md#where-the-marks-are) | Set by `deploy/render.mjs` when a shop sends them |
| `ORDER_EMAILS_BY_BACKEND`, `ORDER_EMAILS_AGAIN_SECONDS` | The shops whose [order emails the back end sends](ORDER-EMAILS.md#sent-by-the-back-end), with commas; and the seconds between two tries of what couldn't be handed over, 60 when left out | No |
| `SETTINGS_ON_DEMAND`, `SETTINGS_CACHE_URL` | `1`: [a shop is loaded when somebody opens it](PUBLISHED-SETTINGS.md), and the cache that several servers share | No |
| `CATALOGUE_SECONDS` | How long a price is kept; 30 when left out | No |
| `BACK_SECONDS` | How often, in seconds, the shop looks whether what customers wait for [is back](ASKED-FOR.md); 300 when left out | No |
| `RELEASE`, `HOSTNAME`, `PORT`, `NODE_OPTIONS`, `KEEP_ALIVE_TIMEOUT` | Set in the `Dockerfile` | Set |

| Dashboard | What |
|---|---|
| `DATABASE_URL`, `DASHBOARD_ORIGIN`, `DASHBOARD_SECRET` | Its database, address and secret |
| `ACCESSLOBBY_ISSUER`, `ACCESSLOBBY_API`, `ACCESSLOBBY_CLIENT_ID`, `ACCESSLOBBY_PRIVATE_KEY` | Staff sign-in |
| `OWNER_PERSON_ID` | The first platform owner |
| `SETTINGS_KEY`, `PREVIEW_ORIGIN` | The same as on the shop's server |
| `IMPORT_FILE` | Records to copy as drafts on the first start, with their menus, home page, pages, articles and topics, and without pictures. Their addresses count as the platform's own |
| `SHOP_ACCOUNTS`, `SHOP_ACCOUNTS_KEY` | [Asking for customer accounts of a new shop](SIGN-IN.md#asking-for-accounts-of-a-new-shop). Optional. The key is secret |
| `PLATFORM_DOMAIN`, `PLATFORM_TARGET`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_API_TOKEN`, `DNS_SERVERS`, `DOMAIN_SECONDS` | [Brands' own domains](DOMAINS.md#switching-it-on). All optional |
| `MEDUSA_URL`, `MEDUSA_ADMIN_KEY` | Medusa's address and a secret admin key, to show [each brand its own orders](BRAND-ORDERS.md). Off without them. The address alone also lets the dashboard check a shop before it opens |
| `ERPNEXT_URL`, `ERPNEXT_LOGINS`, `ERPNEXT_SECONDS` | ERPNext's address with https, each shop's own login to send [what customers ask for](ASKED-FOR.md#sent-to-erpnext-by-itself), and the seconds between rounds, 300 when left out. Off without the first two |
| `VAULT_KEY` | Locks the shops' keys, 32 characters or more. The same as on the shop's server. Without it, no key can be put in |
| `IMPORT_FILE` | Records to copy as drafts on the first start, with their texts and menus, and without pictures |

GitHub's own secrets and variables are in [hosting](../runbooks/HOSTING.md). `ERRORS_DSN` (secret, off when empty) and `ERRORS_ENVIRONMENT`, in the shop, the dashboard and the back end, say [where faults are collected](../operations/OPERATIONS.md#collected-faults). The settings (`COPIES_…`, `KEEP_…`) and log events of the copies kept elsewhere are in [their page](../operations/RECOVERY.md#settings).

## The back end

On no server yet. Its settings are in `backend/.env.example`, its tables in `backend/migrations/`, one folder for each area. It answers `GET /healthz` and `POST /medusa/notices` ([how an order arrives](BACK-END.md#how-an-order-arrives)). For the dashboard's server only, with `BACKEND_KEY`: `POST /measuring/add`, `carry`, `report`, `reads`, `sold` and `all` (shapes in `backend/src/measuring/shapes.ts`), and `POST /service/…` for [what customers ask](BACK-END.md#how-what-customers-ask-is-switched): `ask` and `mails` with what the shop sends, the rest for staff's pages (`backend/src/service/service.controller.ts`). `POST /partners/list`, `make`, `change`, `remove` and `report` for [referral partners](REFERRALS.md#kept-by-the-back-end), and `earnings`, `terms`, `decide` and `hand-on` there for [what they earn](REFERRALS.md#what-a-partner-earns), `POST /orders/list` and `one` for [staff's orders](BRAND-ORDERS.md#asked-through-the-back-end), which it asks Medusa for and doesn't keep, `POST /messages/add` for [order emails](ORDER-EMAILS.md#sent-by-the-back-end), `POST /insight/profit`, `/insight/goods` and `/insight/goods/here`, and `POST /marketing/spending/write`, `take-back` and `list` for the page Sales and profit. `POST /catalogue/…` for [offers of outside businesses](OFFERS.md) (`backend/src/catalogue/catalogue.controller.ts`). `POST /search/turn`, `goods` and `done` fill [the search over all stores](SEARCH-ALL-STORES.md), and `/search/search` and `compare` answer it. `POST /ledger/…` for [sellers' money](SELLER-LEDGER.md#asking-it), and `POST /parts/…` for [each seller's part of an order](ORDER-PARTS.md#asking-it), `POST /delivery/…` for [deliveries](DELIVERIES.md#asking-it). For [sellers](SELLERS.md): `POST /sellers/store/…` for a store's staff and `/sellers/mine/…` for the people who sell, whose rights are checked there at each question, and `/sellers/customer/…` for customers. The shop asks for them at `POST /sellers` of the dashboard, with `SETTINGS_KEY` (shapes in `src/settings/sellers.ts`). In the dashboard, staff's own changes come to `POST /api/shops/<number>/partners`, `/spending` and `/offers`. A seller's own changes to offers come to `POST /api/selling/<application>/offers/save` and `move`, and pictures to `/pictures`, as bytes. A store's changes to its own products come to the same under `/api/business/<store>`, and `offers/release` puts one on sale. `POST /service/carry` and `/partners/carry` take over once what the dashboard held. `POST /receiving/banks`, `look`, `add`, `list`, `choose` and `take-back` for a business's [receiving accounts](RECEIVING-ACCOUNTS.md), and `main`, `status` and `waiting` for the platform's owner. These and the ones for plans and opening shops name the person who asks ([who may](OPENING-A-STORE.md#who-may)). `POST /plans/offered`, `of`, `choose` and `limits` for a store's [plan](PLANS.md), and `all`, `make`, `change`, `give`, `settle`, `rates` and `rate` for the platform's owner. `POST /opening/business`, `find`, `free`, `begin`, `state`, `connection`, `again`, `open` and `pause` for a business that [opens a store](OPENING-A-STORE.md), and `waiting` and `stuck` for the platform's own people. `POST /privacy/find` and `erase` for [one person's data](ONE-PERSONS-DATA.md), for the platform's owner only; in the dashboard `POST /api/privacy/find` and `erase`. All of it is a POST, so that no name or number stands in a log of addresses. A refusal that a person should read is `{"error": "…"}`. Without the key on its server these are 404, with a wrong one 401. For Medusa's payment module, with `QUOTE_KEY`: `POST /medusa/quotes` ([how a payment is divided](ORDER-PARTS.md#how-a-payment-is-divided)). It makes sales channels, keys, stock places, parcels, refunds and delivery choices through Medusa's admin API ([how](BACK-END.md#how-something-is-made-in-medusa)). It books with [Delivery HQ](DELIVERIES.md#the-contract-with-delivery-hq) under `DELIVERY_HQ_URL`. Its log events: `database_lost`, `delivery_not_followed`, `engine_refused`, `erasing_failed`, `job_failed`, `job_gave_up`, `ledger_compared` (as an error when something differs), `order_needs_a_person`, `order_not_understood`, `persons_orders_unknown`, `round_failed`, `wants_not_sent`, `worker_failed`.

## Log events

One JSON line each, with an `event`. What to do about them: [operations](../operations/OPERATIONS.md#what-the-log-says).

| Event | Written when |
|---|---|
| `server_error` | A page or form failed. Shop, page, kind of error and a reason with emails, long numbers and quoted text taken out. Once for each failure (`src/lib/fault.ts`) |
| `complete_failed` | A basket could not be turned into an order now |
| `charge_unclear` | A payment in another currency came without its exact amount, or with one that doesn't fit the basket. With `cart` and `provider`. Nobody was sent to pay |
| `customer_not_made` | Medusa refused to make a customer for a signed-in person, for another reason than a taken email. With `status` and `type` |
| `customer_name_not_kept` | A name changed at AccessLobby could not be written to Medusa. The page went on |
| `customer_joined`, `customer_left` | Somebody started or stopped using their account in this shop. With `how`, never with who |
| `customer_not_on_basket`, `account_left_out_of_checkout`, `own_prices_failed` | A signed-in customer went on as a guest, or with public prices |
| `sign_in_failed` | A sign-in was refused or broke |
| `trade_request_not_sent` | A business's request was not taken. Only the answer's status is logged |
| `trade_request_not_kept` | The dashboard didn't take a business's request to keep it. With the status |
| `order_email_…` | [What each one means](ORDER-EMAILS.md#what-the-log-says) |
| `trade_request_failed`, `trade_request_waits`, `trade_request_stopped` | From the back end: ERPNext didn't take a request and it is tried again; no login for that shop yet; it is given up and a person has to look |
| `message_not_sent`, `message_too_old`, `mail_not_passed_on` | From the back end: an email wasn't sent, or is too old to go out. From the dashboard: it couldn't pass one on. Never to whom |
| `orders_away` | From the dashboard: the back end didn't answer about staff's orders |
| `return_request_sent`, `return_request_failed` | A customer's request to return something went to staff, or did not. The order's number in Medusa and the mail service's code only |
| `help_message_sent`, `help_message_failed` | A customer's message went to staff, or did not. The topic or the mail service's code, never who wrote or what |
| `joining_asked`, `joining_failed` | [A business asked to join](ASKING-TO-JOIN.md), and which of the two it wants; or the dashboard didn’t answer or refused. From the shop and the dashboard, never who asked |
| `request_not_kept`, `requests_unavailable`, `answer_not_sent` | The dashboard did not take a customer's message, can't be asked for answers, or an answer's email didn't go out. Never who or what |
| `request_failed` | In the dashboard: a request of a shop's server could not be saved |
| `wanted_sent`, `wanted_failed` | A customer's [request for a missing product](ASKED-FOR.md) went to staff, or did not. What kind of request only |
| `back_not_known` | Medusa or the dashboard could not say whether something is back. It is asked again |
| `quote_request_sent`, `quote_request_failed` | A request for a price went to staff, or did not. Its number and the mail service's code only |
| `newsletter_failed`, `newsletter_full` | The list software did not take a sign-up; the day's confirming emails for a shop are used up |
| `renew_failed` | A kept answer could not be renewed |
| `delivery_ahead_failed` | Medusa gave no delivery choices for the product page, or for the basket (`basket`). The page then shows none |
| `settings_unavailable`, `settings_refused`, `settings_copy_failed` | The dashboard can't be reached, a record broke a rule, or the copy could not be written |
| `all_stores_not_read`, `all_stores_silent` | A store could not be read for the [search over all stores](SEARCH-ALL-STORES.md), with the store and why, and is tried again; or that search did not answer a page. Never what was searched |
| `search_unknown_place` | From the back end: a product in Medusa names a seller place that isn't in its store. It is found without its seller |
| `all_stores_failed` | From the dashboard: the back end didn't answer about that search |
| `sold_unavailable` | The pieces sold could not be read. The last ones stay |
| `reviews_unavailable`, `review_not_saved` | The approved reviews could not be read, or a customer's review could not be saved |
| `totals_not_sent`, `totals_refused` | The dashboard did not take the day totals: they are sent again, or were dropped |
| `picture_failed`, `icon_failed`, `pictures_not_kept`, `picture_not_fetched`, `picture_not_kept` | A picture could not be fetched, resized or kept |
| `draft_not_understood` | From the dashboard: a shop's draft could not be read, so its preview was left out. The other shops and what is public go on |
| `domain_changed` | From the dashboard: a brand's domain has a new status |
| `domain_waits`, `domain_service_failed`, `domain_step_failed`, `domain_round_failed` | From the dashboard: why Cloudflare isn't ready with a domain; Cloudflare refused or didn't answer; one domain or a whole round failed and is tried again |
| `totals_failed` | From the dashboard: a batch of day totals could not be saved |
| `totals_handed_over`, `totals_not_handed_over` | From the dashboard: the back end has what was counted before, with the number of rows; or not yet, and it is tried again every minute |
| `service_not_used` | From the dashboard: `BACKEND_PARTS` names `service`, but it holds requests or wishes of its own, so it goes on keeping them itself. `partners_not_used` says the same of referral partners |
| `service_moved`, `service_not_moved`, `partners_moved`, `partners_not_moved` | From the dashboard, with `move` in `BACKEND_PARTS`: its own lists were copied to the back end, with how many of each; or the back end refused, with the reason, and a person has to look at both lists |
| `plan_without_price` | From the back end: a store owes a month, but its price can't be said in its country's money, because [the rate](PLANS.md#which-currency) is missing. It isn't charged |
| `account_change_not_told` | From the back end: somebody asked for [another account](RECEIVING-ACCOUNTS.md), and `MAIL_SENDERS` has no `platform`, so no owner got an email. The page and the history show it |
| `opening_away`, `brand_not_told` | From the dashboard: the back end didn't answer about [opening a shop](OPENING-A-STORE.md), so nothing was changed there; or it didn't hear that a brand was renamed, suspended or closed. It hears it the next time anybody opens one of the company's money pages, and the shops of a suspended brand are closed at once all the same |
| `service_away`, `mails_not_read`, `service_history_late` | From the dashboard: the back end didn't answer about what customers ask, or its lines for the history couldn't be written yet. Tried again within a minute. For referral partners: `partners_away`, `partners_history_late`. For ways of delivery: `delivery_history_late` |
| `registry_listed`, `registry_left_out`, `registry_not_listed` | From the dashboard: the back end's registry knows the brands and shops, with how many; or some it couldn't take over, by their short name and why, and a person has to look; or it didn't answer, and is asked again within a minute |
| `profit_away` | From the dashboard: the back end didn't answer the page Sales and profit or its form, or the page What sells |
| `stock_not_read`, `product_not_understood` | From the back end: a look at a channel's stock failed, with the channel and the reason, and is tried again within five minutes; or a product of Medusa isn't as we know them, with its number |
| `seller_not_told` | From the back end: a seller has no email address, or nobody can send it, so [an email](SELLERS.md#emails-to-sellers) was not sent. Which one, and why |
| `backend_settings_wrong` | From the dashboard: `BACKEND_URL` or `BACKEND_KEY` is missing, too short or not an address it may use. The dashboard then does the work itself |
| `medusa_failed` | From the dashboard: Medusa did not answer about orders, products or stores, or refused the key. Only the kind of question and the status |
| `visitor_unknown` | A form or search came, and nobody trustworthy says from whom, so no limit works. At most once an hour for a shop |
| `visit_not_sent` | Umami did not take a page view. At most once in ten minutes for a shop |
| `vital` | A speed report from a visit: shop, kind of page, numbers. Nothing about the person |
| `shop_away` | From the Worker: the shop did not answer |
