# Every theme is its own design system, on one shared commerce foundation

**Decided** by the owner, 24 December 2026. How it is built is **RECOMMENDED**, and has begun with the product page: [themes](../architecture/THEMES.md).

**Context.** The owner wants themes that differ in how people shop, not only in colour. We measured the six designs with the same products: the headers share 56% of their page structure on average, but product pages share 92%, lists 96% and baskets 100%. The shared pages read tables of options for each design (`src/components/designs/shared.ts`), so each new design adds conditions to pages that belong to all of them.

**Decision.** Two layers.

- **The shared commerce foundation** owns sign-in, products, stock, prices, the basket, orders, checkout, data and business rules.
- **Each theme** owns its look, tokens, components, page layouts, ways of shopping and its own list of settings. The dashboard's Theme Settings page follows the chosen theme.

This replaces "A design is one stylesheet, with a few parts of its own" ([decisions](README.md#the-build)). That design stays in use until the themes take over, one at a time.

**Looked at instead.**

- *One shop with many skins*, as today and as in Squarespace: the least work, but every shop buys and browses alike.
- *Themes that inherit from a parent*, as in Shopware and Alokai: quick to begin, but a change in the parent moves shops nobody meant to touch.
- *A separate app for each brand*, as Medusa's and Vercel's starters lead to: real freedom, but every fix is made many times, and a new brand needs a release of its own.

**What follows.**

- Good: a theme can suit its trade, and the shared pages stop collecting conditions.
- Bad: a new shared feature must be fitted into every theme, and every theme needs its own tests. So a theme is built when a real brand needs it.
- Checkout's fields, checks and payment steps stay in the foundation. A theme only places them.
- Think again if the second and third theme show that fitting a feature in costs more than the difference is worth to brands.

**Evidence.** The measurement and the trial builds of 24 December 2026, described in [themes](../architecture/THEMES.md#what-we-tested).
