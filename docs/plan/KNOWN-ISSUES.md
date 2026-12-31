# Known issues, debt and risks

What is wrong, missing or fragile. **VERIFIED** on 24 December 2026 at `ea10edc`, unless a line says otherwise. Remove a line in the pull request that repairs it. What comes next is in [the roadmap](ROADMAP.md).

A weakness that somebody could use against a running site never goes here: [SECURITY.md](../../SECURITY.md).

## Faults and gaps

| What | Effect | Way out | Who |
|---|---|---|---|
| Production is not set up, and `/intl` is not switched on | No customer can reach the shop | [The set-up](../runbooks/HOSTING.md#production), after the tests on staging | Owner |
| No message goes to a customer about an order | They only have the order page, and its private link if they saved it | For a new order: switch on [the order email](../architecture/ORDER-EMAILS.md), which is built. For sent and cancelled: a sender in Medusa | Owner, then Medusa's team |
| A paid basket whose page was closed becomes an order only through Paystack's message to Medusa, or "Check again" | An order can be late if that message is lost. Medusa's alarm reports it | A timer | Medusa's team or us |
| When Medusa's program dies at one moment of making an order, that order stays behind unpaid, and the customer's paid order comes as a second one about two minutes later. Tried on our own machine, 25 December 2026: three of eight stops | The customer pays once and gets one paid order. Staff see two, and could pack both | Pack only what is marked paid. Medusa removes the unpaid one | Staff, then Medusa's team |
| Two lines of one basket can take the same stock, when packs and single pieces are both sold | More is sold than there is | Repaired in Medusa's January release (`c72c2a7`), tried on our own machine on 28 December 2026. Packs stay off until that release is on production | Medusa's team |
| A brand's own domain has its road to the shop ready in `deploy/`, switched off. Tried with a pretend DNS and a pretend Cloudflare only | A new brand's domain leads nowhere until it is switched on, once for all brands | [Switching it on](../architecture/DOMAINS.md#switching-it-on) | Hosting, then owner |
| A shop's staff can see orders and products in the dashboard, not change them | Packing, cancelling and refunds wait for whoever works in Medusa; products for the PIM and ERPNext | M17 in [the requests](REQUESTS-TO-TEAMS.md) | Medusa's team, then the dashboard |
| Paystack works only for the shops named in Medusa's code | A new shop can't take online payments | A setting for each channel | Medusa's team |
| With about 25 people buying at the same moment, the steps of the checkout take 3 to 5 seconds. **VERIFIED** on our own computer on 31 December 2026, not on a server | Slower than [the target](PASS-MARKS.md) of 2 seconds at most | More Medusa processes, M20 in [the requests](REQUESTS-TO-TEAMS.md) | Medusa's team |
| Lists sort and filter by the public price | A business with its own prices sees them out of order | Accepted for now | Catalogue |
| In Ghana the town is typed and not checked, neither its spelling nor its region. The area shares one box with the street. **VERIFIED** in the code on 31 December 2026 | A rider searches a line of text; a town can stand under the wrong region, and the region decides the deliveries | A list to choose from: [what is agreed](../architecture/DELIVERY-CHOICES.md#places-what-is-agreed-with-the-other-teams) | Delivery Engine team's list first, then checkout |
| A basket filled before sign-in shows public prices until the address is saved | Surprise, never a wrong charge | Accepted for now | Sign-in |
| A guest who lost the private link can't find the order again | They must contact staff | M10 in [the requests](REQUESTS-TO-TEAMS.md) | Medusa's team |
| An order made as a guest can't be added to an account | The customer doesn't find it there | [Built here and at Medusa](../architecture/SIGN-IN.md#a-guests-order-in-a-later-account), switched off until Medusa's half is on staging, after the opening | Sign-in, Medusa's team |
| The page can't say that goods are used, what fits which vehicle, or a price for one kilo or litre | Such goods should not be sold here yet | [What our shop lacks](../architecture/PRODUCT-KINDS.md#what-our-shop-lacks) | PIM and Bridge first, then catalogue |
| The search's list of words that mean the same holds general English only | A local trade word finds nothing | Store staff [confirm the list](../architecture/SHOP-SEARCH.md#words-that-mean-the-same) and add theirs | Owner, then catalogue |
| With more than one container of a shop (`SHOP_COPIES`, off everywhere), a page sometimes fails with 500 while one release replaces another: 1 of 1,875 on 25 December 2026 and 1 of 2,101 on 28 December, both in the rehearsal. The second time it was a basket page, the only page that this step reads. The last 40 lines of each container that still ran held no error, and those of the replaced containers were already gone. The same commit passed when it ran again (0 of 2,246). So the cause isn't proven. Probably a container closed a connection just as the router used it | A reader sees an error and loads again | Let a stopping container finish what it has before it closes. Before `SHOP_COPIES` is used | Hosting |
| Some product texts have a heading with nothing under it | Looks unfinished. It comes from the old shop's data | Repair in the PIM | PIM |
| French words were written by a machine | Wrong or odd sentences | A French speaker | Owner |

## Debt

| What | Why it matters |
|---|---|
| `REQUESTS-TO-TEAMS.md` holds requests, answers and dates in long table cells | Hard to read and easy to collide on. When the shop is open, close it and keep open items as issues |
| Kept answers live in each copy's memory | Each copy asks Medusa for itself, and a restart starts again. Limits for visitors are counted over all copies once `LIMITS_URL` is set, which no server has yet: set it before more than two copies answer ([more](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts)) |
| Marks of sent order emails are in a folder of one server | Right while both copies run on one server. More servers need Medusa's mark, M13 in [the requests](REQUESTS-TO-TEAMS.md). Order emails are off |
| Cloudflare's networks are written in `src/lib/visitor-address.ts` | When Cloudflare adds one, visitors who come through it to a shop without an edge key share one count, until it is added |
| The rules for a shop record are written twice: in `src/settings/`, and as fields in `dashboard/src/shops.ts` | A new setting must be added in both. `dashboard/tests/settings.test.ts` fails when one side misses it, or has other choices or limits. Settings that only the server's file may set are listed there with the reason |
| The whole list of products is read into memory | Measured with made-up products: quick to about 50,000 in one shop, where the list takes 136 MB and reading it asks Medusa 250 times ([the numbers](../architecture/PHONES-SPEED-PICTURES.md#with-many-products)). What reading 50,000 costs Medusa is **UNKNOWN** |
| Fixed ports in the browser suites | They can't run at the same time on one machine |
| Two lock files with packages that must match | Easy to update only one |
| No tool for style | Differences come up in review |
| A test database's file is in git's history | Harmless, looked through in PR 54. History is not rewritten for it |

## Risks

Those of the architecture are in [the technical risk register](TECHNICAL-RISKS.md).

| Risk | Likely | Harm | What we do |
|---|---|---|---|
| The first real payment shows something no test did | Medium | High | Test mode first, one small order and its refund, then open. Payment closes with one setting |
| Prices, stock or sellers arrive wrong from other systems | Medium | High | The shop shows nothing without a seller, and asks Medusa again before payment |
| The set-up of `/intl` harms the website beside it | Low | High | A rehearsal, a check before and after, and it switches itself off |
| Many changes at once break each other | Medium | Medium | Areas with owners, small merges, all checks on `main` |
| Only the owner can do certain steps | High | Medium | Ask early, with exact steps. **RECOMMENDED:** a second trusted person |
| Knowledge stays in one person's or one agent's session | Medium | Medium | [These documents](../../PROJECT_KNOWLEDGE_INDEX.md), and their review |
| The daily limit of Cloudflare's free plan in a campaign | Low now | Medium | Look before a campaign: [hosting](../runbooks/HOSTING.md#cetechbpacomintl) |
| Dependence on Medusa's and AccessLobby's own changes | Medium | Medium | Orders tested on a fixed version of their code; the version is moved on purpose |
