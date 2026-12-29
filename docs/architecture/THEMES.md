# Themes: independent design systems on one foundation

**RECOMMENDED**, 24 December 2026, and begun. The direction is [decided](../decisions/independent-themes.md). Built so far is under [what works now](#what-works-now); the rest of this page is the plan. How the six designs work is in [designs](DESIGNS.md).

## What works now

- **Product page facts.** `src/commerce/product.ts` gives one object with everything a product page says and does: words, prices ready to print, stock, seller, choices with their links, price steps, files, rating, and the address and fields of the basket form. The usual page (`src/components/catalogue/product-view.tsx`) draws from it, for the one design without a page of its own, Market.
- **Key points.** `src/commerce/points.ts` reads the first list and the first sentences out of a product's description, for themes that show them while the PIM sends none of its own.
- **Home page facts.** `src/commerce/home.ts` gives what a country's home page can show: the categories, the newest products, the collections and what prices need. The usual page is `src/components/home-view.tsx`.
- **List page facts.** `src/commerce/list.ts` gives what a category, a brand, a collection, a seller, a search and the list of all products can show: the products, their number in words, the filters in groups, the filters in use with the link that takes each off, the order, the page links, narrower lists, staff's words and what is true of the whole list. Every link comes with its address and its `rel`, and every form with its fields, so a theme works out nothing itself. The usual page is `src/components/catalogue/list-view.tsx`. The route's `list.tsx` chooses between it and the theme's, and keeps the search engines' data and the "not found" past the last page.
- **Card facts.** `src/commerce/card.ts` gives what a product's card says: the lowest price and whether "from" belongs before it, the price before a sale, a business's own price, the amount in local money, the lowest price for more pieces, the unit, the condition, stock, colours, the first specifications, and the versions that can be ordered. The shared card (`src/components/catalogue/product-card.tsx`) draws from it.
- **Basket and checkout facts.** `src/commerce/basket.ts` gives the basket: its lines, what to know about each, the amounts, delivery, who sells, duties, the links to share it or ask for a quotation, and others of its kind. `src/commerce/checkout.ts` gives the three steps before paying, one at a time: the boxes with what is wrong in them, the ways of delivery for each seller, the ways to pay, and the hidden fields. Both use `summary.ts` (lines and amounts, ready to print) and `delivery.ts` (ways of delivery with words and prices). The usual pages are `src/components/basket/basket-view.tsx` and `src/components/checkout-view.tsx`. What the forms do stands in the `route.ts` files, which no theme touches. The page with the exact amount in another currency, the waiting page and the order are the same in every theme so far.
- **The contract.** `src/themes/contract.ts` says what a theme gives: its settings and, so far, a home page, a list page, a product page, the basket, the checkout and the pages staff write (`Written`: delivery, returns, help and the like). A page it leaves out is the usual one, so a theme takes over page by page.
- **Loading.** `src/themes/registry.ts` has one line for each theme and loads only the shop's. Six themes are in it: `atlas`, `volt`, `clay`, `bloom`, `folio` and `studio`. `clay` draws its own product page (the long facts and the delivery stand in two columns under the pictures and the words) and takes the rest from `src/components/designs/` until it moves over.
- **Checks.** `tests/unit/themes.test.ts` refuses a new place that asks which design a shop has, looks in `src/commerce/`, and a theme that loads another theme, a design or `src/lib/medusa.ts`.
- **Atlas.** `src/themes/atlas/` draws its own header, footer, home page, lists, product page, basket, checkout and written pages, and has its own styles for the account. A written page puts each part in a card, two in a row when all are short, and beside them the shop's other pages and its store. A page of three or more questions and nothing else opens one answer at a time. Its header and footer still come in through `src/components/designs/index.ts`, until the contract takes them over. Its product page follows the owner's picture part by part, was measured beside it at the same width, and leaves out what has no data.
- **Atlas's lists** (`src/themes/atlas/list.tsx`, the first theme with its own). The name stands on the shop's colour, and the filters are one card with a drawing beside each group's name. Above the products are quick choices for what is in stock, on sale and the four largest brands, because a phone hides the filters behind a button. They are plain links that `writeQuery` makes, marked `nofollow`. A shopper can show the products in rows, each with its first details (`views.tsx`); the browser remembers it. Two settings: rows at first, and the quick choices. After the products follow what staff wrote, the price list, the brands and the way to wholesale prices. `tests/access/list.test.ts` tries it, also without scripts.
- **Atlas's basket** (`src/themes/atlas/basket.tsx`, `trail.tsx`, the first theme with its own). Each product stands on a card. On a phone and a tablet the total and the way to the checkout stay in sight above the lower bar. The shop's messages stand above that bar, and what has the focus scrolls out from behind it (`tests/access/atlas-basket.test.ts`); a theme with a fixed bar of its own needs both.
- **Atlas's checkout** (`src/themes/atlas/checkout.tsx`, the first theme with its own). The three steps hang on one line: a step that is done shows its answer and a way back, the one at hand stands on a card, and the next ones are names. Who sells, taxes and duties stand right above the button that pays. The forms, their fields and the payment are the foundation's. `tests/web/atlas-checkout.test.ts` walks from the empty basket to the payment page without scripts, sends only what each form holds, and looks that no page hands a whole address, basket or product to a browser component. Another theme's checkout can copy that test. The order in short is folded on a phone without scripts, by the classes `inshort` and `sum`.
- **Atlas with little data.** Most products have no specifications yet, so three parts stand in, each only with what is true (`src/themes/atlas/told.ts`, `product.tsx`):
  - "Key Specifications" and the drawings under the picture read the product's own list. Only a line with one plain meaning becomes a fact, in its own words: "Made in Italy", "1 year warranty", "180 to 260 V". Any other line stays a point. Under the drawings a name loses the word "type" ("Quick-On Connection"), and "Size: One" gets no drawing. As soon as the PIM sends one specification, only the PIM's are used.
  - "You May Also Need" holds what the PIM says goes with it, or others of its category. Without those the shop's newest products stand there under "You May Also Like", a title that claims less.
  - The delivery card names the region once, in its list, and keeps each line short: "Next working day", the price and the hour. What happens after that hour stands behind the tap, in Medusa's own words.
  - On a page of the shop's own, a list whose lines start with bold words becomes cards, and a numbered list becomes steps. Staff write nothing special for it.
  - A page of the shop named `help`, `faq` or `questions` opens on the product page: each heading that ends with a question mark, with its answer.
- **Volt.** `src/themes/volt/` draws its own product page: delivery costs above the price (after it on a phone and a tablet), the first specifications as tiles under the pictures, and what goes with the product in a box under them, or in the buying column when neither opening hours nor price steps make that one long. Key features, with what the product suits, stand on a dark panel with the second picture. A product without enough specifications for tiles shows its points under the pictures instead, also those from the first list in its text. Long specifications stand in two columns with a small drawing for each group (`marks.tsx`), questions and answers fold out, and a product without others of its kind ends with the newest ones (`newest` in the facts). Its **lists** (`list.tsx`) have the filters on a grey panel that stays in sight, one line with the name, how many there are and how they are shown, a picture for each category below, and one line of quick choices: the specification that most of these products have, such as the voltage, or the brand where products are of many kinds. A tap there replaces the choice, while the boxes of the panel add to each other. One setting turns that line off. What is true of the list stands after the products. Its styles are in `styles/`. The rest of Volt still stands in `src/components/designs/`: also `volt-page.tsx`, where a page staff wrote stands on panels: the page `contact` begins with phone, WhatsApp and email on cards, and a long page has a list of its parts beside it.
- **Bloom.** `src/themes/bloom/` draws its product page: one large picture with the key points under it, and one panel with everything needed to buy, where the longer texts open from the side. Summary, points, model, uses, questions and what goes with a product come from the PIM's fields when they arrive. Until then the first list in the description or the first specifications stand in, and otherwise the description itself. Its other pages still stand in `src/components/designs`.
- **Studio.** `src/themes/studio/` draws the product page of the furniture design: all pictures on the left, and on the right the name with the brand beside it, a short description, the price, the choice and the buttons, then lines that open. Under it stand white panels: the details beside the description, the brand with a few of its categories and products, and the reviews with how many gave each number of stars. The details always have what is known about every product (brand, code, category), so the panel is there before the PIM sends specifications. A box says a price is lower only when the shop's own prices say so. Four settings: that box, delivery open or folded, the brand panel, and links to share. The rest of Studio is still a design in `src/components/designs/`.
- **Folio.** `src/themes/folio/` draws the product page of the bookshop design: the cover stays in sight, the words stand in one column, and the rest is folded under a few headings. Delivery is the first of them and names the lowest paid price while it is closed; the shop's address and hours are the last. A product without a photo gets a drawn cover with its name and its author or brand. A product with an author (the specification with the code `author`, whatever it is called) shows every author as a link (a text with several names in it is shown without one) and "More by" the first one; any other product shows its brand in the same places. The brand's text for the lists stands there as "About". Seven settings: names under covers, articles above the footer, an open description, open delivery choices, links to share, and two for its lists. The rest of Folio is still a design in `src/components/designs/`.
- **Folio's lists** (`src/themes/folio/list.tsx`). Ruled rows of covers with the filters joined to them: the author first, then the brand, and the price near the end. A category ends with an index from A to Z of who wrote what is in it, each name a link to that person's books (`nofollow`, because it is a filter). A text with several names gets no entry. The category's brands always follow, because search engines find their pages through these links: as an index where nothing has an author, else in a row. It stands only under the plain list, because under filters it would name people whose books aren't there. A search that finds nothing shows its words on a drawn cover, beside what may have been meant and where to look. On a phone the filters and the order are two halves of one bar. Two settings: filters open at first, and the index.
- **Theme settings.** Under a shop's "Look and contact", the dashboard draws the settings of the design that is chosen, from that theme's own schema. Another design shows other ones, and one without settings shows none. The shop's record keeps only what staff changed, for each theme apart (`themeSettings`), so changing the design and going back loses nothing, and an untouched setting follows the theme. A value that a newer theme no longer accepts gives way to its default; it never closes a shop.

A setting is a choice, a number, yes or no, a colour or a short text. Pictures, and texts in two languages, stand in the shop's record instead, where every design can use them. The dashboard shows the designs as pictures to choose from and the draft beside the form ([its guide](../../dashboard/README.md)). There are no ready-made starting looks yet.

### To make a theme

1. A folder in `src/themes/`, with an index whose default export is `theme({ settings, Home, List, Product, Basket, Checkout })`. A page it leaves out is the usual one.
2. `settings` stands in `settings.ts` in that folder, as its default export, with its line in `src/themes/settings.ts`. It is a flat Zod object. Every field has a default, limits where they make sense, and `.meta({ title, description, ui: { group, options } })` for the form; `colour()` makes a colour. The file loads nothing but zod, because the dashboard reads it without the theme's pages. A new setting needs no step in the dashboard's database.
3. `Home` and `Product` get `facts` and `settings`, and staff's own arrangement of the home page is in `facts.w.shop.content.home`. On the product page, draw the way back with `<Breadcrumbs>` from `src/seo/structured.tsx`, because search engines read it too.
4. `List` gets `facts` with `found`, because a country without prices always gets the usual page. Three things to get right:
   - `found.empty` tells three empty pages apart: `list` (nothing here at all), `words` (nothing for this search, with categories to go to in `instead`) and `filters` (nothing with these filters, with `clear` as the way out).
   - A group of filters is `choices`, `switches` or a `range`. Draw all three kinds, tell groups apart by `key`, and put colour dots where `colours` says so. `<FilterForm>`, `<ListFrame>`, `<Range>` and `<Columns>` in `src/components/catalogue/` are there to use, and their forms also work without scripts.
   - Products stand on the shared card or on the theme's own, always with the shared basket button, quick view, saved list and comparison. `found.products` are whole products with trade prices, so never hand them to a "use client" component. For a card of its own a theme asks `cardsOf(products, selling, versions)`, says everything in `price` as well as `condition` and `gone` (a test looks for them, once the file names `CardFacts` and prints `price.now`), and draws `<AddOrChoose>` with the `kinds` and `<Keep>` from the shared parts. `CardFacts` hold the whole product too, so they stay on the server. A new address parameter belongs in `query.ts` and in `ENDLESS` in `src/seo/files.ts`, never in a theme.
5. `Basket` and `Checkout` decide how it looks and never what happens:
   - The basket is also drawn while it is empty (`facts.basket` is null). `Checkout` draws three steps, told apart by `facts.step`.
   - Send every form to its `action` with exactly the field names in the facts, and the `hidden` fields as they are: they hold the amount and the day the customer has seen, and the shop asks again when either changed.
   - Show `facts.error` in a `<Notice>`, and say who sells, taxes and duties where the customer pays, not in a part that is folded on a phone. A test names what every such page has to say.
   - `<LineQuantity>`, `<LineRemove>`, `<RegionField>`, `<Arrives>`, `<Code>`, `<SendingBasket>`, `<SignInAtCheckout>` and `<JoinAtCheckout>` are there to use. Everything works without scripts.
   - Never hand `facts` whole to a "use client" component, only the single words and prices it shows. `to` and `form.boxes` hold the customer's name, address, phone and email, and `alike` gives whole products with trade prices.
   - Every theme with its own `Checkout` brings a web test that walks all three steps in that theme, without scripts, to the payment page. Copy `tests/web/atlas-checkout.test.ts`, and also run `tests/web/sellers.test.ts` in the design, for a basket with several sellers. The word list in `tests/unit/themes.test.ts` shows that a word is in the file, not that the form sends it.
   - The shop's header, menus and footer are hidden while an element with the class `phases` is on the page (`styles/checkout.css`), so give the steps that class and draw `<CheckoutTop>`, or a way back of your own.
6. Search `src/components` for a class name before a theme uses it. A theme's styles hold for the whole page, so a name the shared menu or quick look also uses [changes them too](../../LESSONS_LEARNED.md#the-list-whose-styles-reached-into-the-menu). Run all of `tests/access` for the design after new styles.
7. A bar that stays at the bottom of the screen covers what is behind it. Raise the shop's messages (`.said`, `.app-bars`) above it and give the page `scroll-padding-bottom`, so that nothing with the focus is hidden (WCAG 2.2, 2.4.11). axe doesn't find this; `tests/access/atlas-basket.test.ts` shows how to test it.
8. Learn from another theme's tests and from what it has to say, not from its markup. Copied pages look alike, and rule 3 below counts that. A number such as "1–24 of 60" comes from the page's size in the address (`query.show ?? PER_PAGE`), never from how many products arrived.
9. Interactive parts stand in a "use client" file, asked for through `next/dynamic` in another "use client" file. Otherwise every shop downloads them.
10. A line in the registry, and the steps in [designs](DESIGNS.md#adding-one) for its name, its stylesheet and the dashboard.

## Who owns what

| The foundation, once | Each theme, its own |
|---|---|
| Products, stock, prices, sellers, the basket, checkout's fields and checks, payment, orders, accounts | Tokens, letters, spacing, grid and the widths where the layout changes |
| Addresses, countries, languages, search-engine data, the offline app, security rules | Every component, from buttons and cards to windows and menus |
| Publishing, versions, the brand's logo, names, menus and pages | Header, footer, home sections, list, product page, basket, checkout's layout, account pages |
| Unstyled behaviour that is hard to get right: windows, menus, sliders, tabs | Movement, phone layouts, its settings and its ready-made starting looks |
| Tests that every theme must pass | Its own tests on top |

The foundation gives a theme facts and actions. It never gives it markup, a class name or a colour.

## The shape

```text
src/app/s/[storefront]/[country]/[lang]/   thin routes: get facts, load the theme, hand over
src/commerce/                              facts and actions for each kind of page
src/behaviour/                             unstyled windows, menus, sliders, tabs
src/themes/contract                        what every theme must provide
src/themes/registry                        the themes, each loaded on its own
src/themes/<name>/                         settings, tokens, presets, components, sections, pages, styles, tests
```

- **The contract** is a TypeScript type: an id, a version, a settings schema, presets, home sections, a step that brings old settings up to date, and one component for each kind of page.
- **Settings** are one Zod schema in the theme. The shop checks values with it. The dashboard draws its form from the same schema, so nothing is written twice.
- **The record** holds the theme's name, its version and only the values staff changed, kept apart for each theme. Changing the theme and going back loses nothing, and an untouched setting follows the theme's own default.
- **Themes are our code**, released with the app. Nobody uploads one, so no stranger's code runs beside a payment page. Changing settings needs no release.

## Rules for every theme

Tests check the first two in every pull request. The third is a goal that most themes don't meet yet ([measured](#what-we-tested)).

1. No file outside the themes folder asks which theme is chosen.
2. No theme imports from another. Copying a part is fine.
3. Product pages, lists and baskets of two themes share less than 70% of their page structure. That is where our most alike headers stand today.
4. Price, stock, delivery cost, seller and total stand on every page that owes them to the customer.
5. Each theme and each starting look passes the shopping test, also without scripts, and [the pass marks](../plan/PASS-MARKS.md).
6. A product page puts `<Heed notices={x.notices} title={t.heed} />` before its button for the basket, and never cuts the list ([why](PRODUCT-KINDS.md#what-to-know-before-buying)). `tests/unit/themes.test.ts` checks it.
7. A table of specifications draws each line with `<Fact>` (`src/components/catalogue/fact.tsx`), which gives long texts the whole width.
8. The choices of a group are drawn with `<Values>` (`src/components/catalogue/values.tsx`), so that many of them never push the button off the page.
9. A theme's letters hold the cedi sign (₵), or it names a font that does. Of 16 open fonts we checked, 9 had it.

## What we tested

**VERIFIED**, the first and the last two on 24 December 2026 in a copy of the app that was not kept:

- **How alike the designs are**, on 24 December before the first theme. Tags and class names of each part, compared for all 15 pairs, at 1440 pixels with real products. Average shared: header 56%, footer 60%, home 66%, product page 92%, list 96%, basket 100%. Checkout was not measured: the test shop could not place an order.
- **How alike they are since five themes have a product page of their own.** Measured on 25 December 2026 with test products that have twelve specifications, by the share of elements with the same tag and classes inside the page's main part. The code of 24 December, 18:00, was measured in the same way, because the figures above come from another count.

  | Page | Before, six designs | Now, seven designs | Pairs now at 70% or more |
  |---|---|---|---|
  | Home | 81% | 73% | 13 of 21 |
  | Product page | 95% | 76% | 15 of 21 |
  | List | 95% | 93% | 21 of 21 |

  Only Atlas's product page stays below 70% with every other design (58% to 64%). The most alike of the new ones are Bloom and Volt, with 89%. The count sees the page's structure, not its colours, sizes and places, so two pages can look less alike than their figure. A product with few details makes them more alike, because the table of specifications is the same in most.
- **The first theme with its own list.** Measured in the same way on 28 December 2026, on a list with one product: Atlas shares 74% to 79% with each of the other six. That is less than any two of those share (84% to 100%), and still above the goal of 70%. What is left alike is mostly the shared product card and the form with the filters.
- **The second one, on 29 December 2026.** Measured on a category with 24 products, filters and authors, where most of the page is the shared card: Folio shares 70% to 76% with each of the other six, and Atlas 75% to 83%. With one product Folio shares 74% to 89%, because then little is left but the shared card and tools. Getting under 70% needs cards of a theme's own.
- **List pages from facts look as before.** On 28 December 2026, 343 pages of the seven designs were saved before and after the change and compared: categories, brands, collections, search, all products, with filters, orders, later pages, nothing found, French, a seller, and a country without prices. No tag, class, attribute or word differed, apart from the order of attributes. Then filters, order and the way back were tried in Chromium at phone and computer sizes in all seven designs; `tests/access/list.test.ts` keeps that for one of them.
- **Basket and checkout from facts look as before.** On 28 December 2026 the shop's web tests and a walk through all seven designs ran against the code before and after the change, and every basket, checkout and order answer was saved: about 1,530 pages and redirects, with several sellers, discount codes, a rider paid in cash, closed payment, a country with dollar prices, wrong boxes and accounts. Tags, attributes, words and their order were the same. Only links and numbers made at random, clock times and once the place of a menu that arrives late differed. A made-up theme with quite other pages then took an order from the empty basket to the payment provider without scripts.
- **Loading one theme only.** `import()` in server code was not enough: the scripts of all six designs stayed in one file. Putting a design's interactive parts behind `next/dynamic` in a client file gave Volt and Bloom, the two tried, a small file of their own, which only their shops download. The pages stayed the same.
- **One schema for shop and form.** Zod's JSON Schema output kept defaults, limits, labels and our own notes for the form.

**Not tested:** separate styles for each theme without shared class names, and anything with shoppers or staff.

## Order of work

| Phase | What | Go on when |
|---|---|---|
| 1 | Facts and actions for every page, the contract, the checks. The six designs run through one adapter | All six look and work as before |
| 2 | The first theme from scratch: "International Dreams" (`atlas`), from the owner's own picture of a product page. A theme for trade and industry comes later | It passes the rules above |
| 3 | Theme Settings in the dashboard: gallery, form, preview sizes, versions. May start beside phase 2 | Staff change theme and back, and nothing is lost |
| 4 | The six designs, one at a time, the first shop's design last | The option tables and the adapter are gone |
| 5 | Themes for new trades | A real brand is waiting for one |

Phase 1 began on 24 December 2026 with the product page. The first shop keeps its design until the owner chooses another.
