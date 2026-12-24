# Themes: independent design systems on one foundation

**RECOMMENDED**, 24 December 2026. The direction is [decided](../decisions/independent-themes.md); nothing on this page is built yet unless it says so. How shops look different **today** is in [designs](DESIGNS.md).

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

## Rules, checked in every pull request

1. No file outside the themes folder asks which theme is chosen.
2. No theme imports from another. Copying a part is fine.
3. Product pages, lists and baskets of two themes share less than 70% of their page structure. That is where our most alike headers stand today.
4. Price, stock, delivery cost, seller and total stand on every page that owes them to the customer.
5. Each theme and each starting look passes the shopping test, also without scripts, and [the pass marks](../plan/PASS-MARKS.md).
6. A theme's letters hold the cedi sign (₵), or it names a font that does. Of 16 open fonts we checked, 9 had it.

## What we tested

**VERIFIED** on 24 December 2026, in a copy of the app that was not kept:

- **How alike the designs are.** Tags and class names of each part, compared for all 15 pairs, at 1440 pixels with real products. Average shared: header 56%, footer 60%, home 66%, product page 92%, list 96%, basket 100%. Checkout was not measured: the test shop could not place an order.
- **Loading one theme only.** `import()` in server code was not enough: the scripts of all six designs stayed in one file. Putting a design's interactive parts behind `next/dynamic` in a client file gave Volt and Bloom, the two tried, a small file of their own, which only their shops download. The pages stayed the same.
- **One schema for shop and form.** Zod's JSON Schema output kept defaults, limits, labels and our own notes for the form.

**Not tested:** separate styles for each theme without shared class names, the step for old settings, the form in the dashboard, and anything with shoppers or staff.

## Order of work

| Phase | What | Go on when |
|---|---|---|
| 1 | Facts and actions for every page, the contract, the checks. The six designs run through one adapter | All six look and work as before |
| 2 | One new theme from scratch, checkout included. Recommended: trade and industrial, which differs most from what we have | It passes the rules above |
| 3 | Theme Settings in the dashboard: gallery, form, preview sizes, versions. May start beside phase 2 | Staff change theme and back, and nothing is lost |
| 4 | The six designs, one at a time, the first shop's design last | The option tables and the adapter are gone |
| 5 | Themes for new trades | A real brand is waiting for one |

Phase 1 starts after the first shop is steady. No theme work touches a live shop's pages before that.
