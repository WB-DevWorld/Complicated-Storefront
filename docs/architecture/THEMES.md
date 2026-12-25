# Themes: independent design systems on one foundation

**RECOMMENDED**, 24 December 2026, and begun. The direction is [decided](../decisions/independent-themes.md). Built so far is under [what works now](#what-works-now); the rest of this page is the plan. How the six designs work is in [designs](DESIGNS.md).

## What works now

- **Product page facts.** `src/commerce/product.ts` gives one object with everything a product page says and does: words, prices ready to print, stock, seller, choices with their links, price steps, files, rating, and the address and fields of the basket form. The usual page (`src/components/catalogue/product-view.tsx`) draws from it, for the two designs without a page of their own, Market and Studio.
- **Key points.** `src/commerce/points.ts` reads the first list and the first sentences out of a product's description, for themes that show them while the PIM sends none of its own.
- **Home page facts.** `src/commerce/home.ts` gives what a country's home page can show: the categories, the newest products, the collections and what prices need. The usual page is `src/components/home-view.tsx`.
- **List page facts.** `src/commerce/list.ts` gives what a category, a brand, a collection, a search and the list of all products can show: the products, their number in words, the filters in groups, the filters in use with the link that takes each off, the order, the page links, narrower lists, staff's words and what is true of the whole list. Every link comes with its address and its `rel`, and every form with its fields, so a theme works out nothing itself. The usual page is `src/components/catalogue/list-view.tsx`. The route's `list.tsx` chooses between it and the theme's, and keeps the search engines' data and the "not found" past the last page.
- **The contract.** `src/themes/contract.ts` says what a theme gives: its settings and, so far, a home page, a list page and a product page. A page it leaves out is the usual one, so a theme takes over page by page.
- **Loading.** `src/themes/registry.ts` has one line for each theme and loads only the shop's. Five themes are in it: `atlas`, `volt`, `clay`, `bloom` and `folio`. `clay` draws its own product page and takes the rest from `src/components/designs/` until it moves over.
- **Checks.** `tests/unit/themes.test.ts` refuses a new place that asks which design a shop has, looks in `src/commerce/`, and a theme that loads another theme, a design or `src/lib/medusa.ts`.
- **Atlas.** `src/themes/atlas/` draws its own header, footer, home page, top of a category and product page, and has its own styles for lists, the basket, checkout, account and written pages. Its header, footer and top of a category still come in through `src/components/designs/index.ts`, until the contract takes them over. Its product page follows the owner's picture part by part, was measured beside it at the same width, and leaves out what has no data.
- **Atlas with little data.** Most products have no specifications yet, so three parts stand in, each only with what is true (`src/themes/atlas/told.ts`, `product.tsx`):
  - "Key Specifications" and the drawings under the picture read the product's own list. Only a line with one plain meaning becomes a fact, in its own words: "Made in Italy", "1 year warranty", "180 to 260 V". Any other line stays a point. As soon as the PIM sends one specification, only the PIM's are used.
  - "You May Also Need" holds what the PIM says goes with it, or others of its category. Without those the shop's newest products stand there under "You May Also Like", a title that claims less.
  - A page of the shop named `help`, `faq` or `questions` opens on the product page: each heading that ends with a question mark, with its answer.
- **Volt.** `src/themes/volt/` draws its own product page: delivery costs above the price (after it on a phone), the first specifications as tiles under the pictures, what goes with the product in a box beside them, and the second picture beside the description. The rest of Volt still stands in `src/components/designs/`.
- **Bloom.** `src/themes/bloom/` draws its product page: one large picture with the key points under it, and one panel with everything needed to buy, where the longer texts open from the side. Summary, points, model, uses, questions and what goes with a product come from the PIM's fields when they arrive. Until then the first list in the description or the first specifications stand in, and otherwise the description itself. Its other pages still stand in `src/components/designs`.
- **Folio.** `src/themes/folio/` draws the product page of the bookshop design: the cover stays in sight, the words stand in one column, and the rest is folded under a few headings. A product with an author (the specification with the code `author`, whatever it is called) shows every author as a link and "More by" the first one; any other product shows its brand in the same places. The brand's text for the lists stands there as "About". Four settings: names under covers, articles above the footer, an open description, and links to share. The rest of Folio is still a design in `src/components/designs/`.
- **Theme settings.** Under a shop's "Look and contact", the dashboard draws the settings of the design that is chosen, from that theme's own schema. Another design shows other ones, and one without settings shows none. The shop's record keeps only what staff changed, for each theme apart (`themeSettings`), so changing the design and going back loses nothing, and an untouched setting follows the theme. A value that a newer theme no longer accepts gives way to its default; it never closes a shop.

A setting is a choice, a number, yes or no, a colour or a short text. Pictures, and texts in two languages, stand in the shop's record instead, where every design can use them. The dashboard shows the designs as pictures to choose from and the draft beside the form ([its guide](../../dashboard/README.md)). There are no ready-made starting looks yet.

### To make a theme

1. A folder in `src/themes/`, with an index whose default export is `theme({ settings, Home, List, Product })`. A page it leaves out is the usual one.
2. `settings` stands in `settings.ts` in that folder, as its default export, with its line in `src/themes/settings.ts`. It is a flat Zod object. Every field has a default, limits where they make sense, and `.meta({ title, description, ui: { group, options } })` for the form; `colour()` makes a colour. The file loads nothing but zod, because the dashboard reads it without the theme's pages. A new setting needs no step in the dashboard's database.
3. `Home` and `Product` get `facts` and `settings`, and staff's own arrangement of the home page is in `facts.w.shop.content.home`. On the product page, draw the way back with `<Breadcrumbs>` from `src/seo/structured.tsx`, because search engines read it too.
4. `List` gets `facts` with `found`, because a country without prices always gets the usual page. Three things to get right:
   - `found.empty` tells three empty pages apart: `list` (nothing here at all), `words` (nothing for this search, with categories to go to in `instead`) and `filters` (nothing with these filters, with `clear` as the way out).
   - A group of filters is `choices`, `switches` or a `range`. Draw all three kinds, tell groups apart by `key`, and put colour dots where `colours` says so. `<FilterForm>`, `<ListFrame>`, `<Range>` and `<Columns>` in `src/components/catalogue/` are there to use, and their forms also work without scripts.
   - Products stand on the shared card or on the theme's own, always with the shared basket button, quick view, saved list and comparison. `found.products` are whole products with trade prices, so never hand them to a "use client" component. A new address parameter belongs in `query.ts` and in `ENDLESS` in `src/seo/files.ts`, never in a theme.
5. Interactive parts stand in a "use client" file, asked for through `next/dynamic` in another "use client" file. Otherwise every shop downloads them.
6. A line in the registry, and the steps in [designs](DESIGNS.md#adding-one) for its name, its stylesheet and the dashboard.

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
6. A theme's letters hold the cedi sign (₵), or it names a font that does. Of 16 open fonts we checked, 9 had it.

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
- **List pages from facts look as before.** On 25 December 2026, 287 pages of the seven designs were saved before and after the change and compared: categories, brands, collections, search, all products, with filters, orders, later pages, nothing found, French, and a country without prices. No tag, class, attribute or word differed, apart from the order of attributes. Then filters, order and the way back were tried in Chromium at phone and computer sizes in all seven designs; `tests/access/list.test.ts` keeps that for one of them.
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
