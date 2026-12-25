# Known issues, debt and risks

What is wrong, missing or fragile. **VERIFIED** on 24 December 2026 at `ea10edc`, unless a line says otherwise. Remove a line in the pull request that repairs it. What comes next is in [the roadmap](ROADMAP.md).

A weakness that somebody could use against a running site never goes here: [SECURITY.md](../../SECURITY.md).

## Faults and gaps

| What | Effect | Way out | Who |
|---|---|---|---|
| Production is not set up, and `/intl` is not switched on | No customer can reach the shop | [The set-up](../runbooks/HOSTING.md#production), after the tests on staging | Owner |
| No message goes to a customer about an order | They only have the order page, and its private link if they saved it | For a new order: switch on [the order email](../architecture/ORDER-EMAILS.md), which is built. For sent and cancelled: a sender in Medusa | Owner, then Medusa's team |
| A paid basket whose page was closed becomes an order only through Paystack's message to Medusa, or "Check again" | An order can be late if that message is lost. Medusa's alarm reports it | A timer | Medusa's team or us |
| Two lines of one basket can take the same stock, when packs and single pieces are both sold | More is sold than there is | M8 in [the requests](REQUESTS-TO-TEAMS.md). Packs stay off | Medusa's team |
| The shop's compose file doesn't pass on `SETTINGS_URL` and the other names for the dashboard | A dashboard that is online would still not reach the shops | Add the names to `deploy/compose.yml` when it goes online | Hosting |
| A shop's new domain needs a release. The route and certificate are written from `config/cetech*.json` by `deploy/render.mjs`, not from the dashboard's record. Tried on 25 December 2026 | A shop made in the dashboard is known to the app, but its domain leads nowhere | A route for every proven domain, with automatic certificates | Hosting |
| A shop that moves to a new domain leaves no redirect behind | Old links and search results say "not found" | Keep earlier domains in the record | Dashboard, then shop |
| Paystack works only for the shops named in Medusa's code | A new shop can't take online payments | A setting for each channel | Medusa's team |
| The dashboard says "published" when the shop's server has no key for that shop yet | Staff think the shop is open. Its address says "not found" | Check the key before publishing | Dashboard |
| A shop with English only can't be published until its payment label also has French words | A confusing refusal | Ask only for the shop's own languages (`src/lib/config.ts`) | Dashboard, then shop |
| Lists sort and filter by the public price | A business with its own prices sees them out of order | Accepted for now | Catalogue |
| A basket filled before sign-in shows public prices until the address is saved | Surprise, never a wrong charge | Accepted for now | Sign-in |
| A guest who lost the private link can't find the order again | They must contact staff | M10 in [the requests](REQUESTS-TO-TEAMS.md) | Medusa's team |
| An order made as a guest can't be added to an account | The customer doesn't find it there | Not planned | Sign-in |
| The page can't say that goods are used, what fits which vehicle, or a price for one kilo or litre | Such goods should not be sold here yet | [What our shop lacks](../architecture/PRODUCT-KINDS.md#what-our-shop-lacks) | PIM and Bridge first, then catalogue |
| Search knows no synonyms | "Spanner" doesn't find "wrench" | A list from the PIM | Catalogue |
| Some product texts have a heading with nothing under it | Looks unfinished. It comes from the old shop's data | Repair in the PIM | PIM |
| French words were written by a machine | Wrong or odd sentences | A French speaker | Owner |

## Debt

| What | Why it matters |
|---|---|
| `REQUESTS-TO-TEAMS.md` holds requests, answers and dates in long table cells | Hard to read and easy to collide on. When the shop is open, close it and keep open items as issues |
| Limits and kept answers live in each copy's memory | Right for two copies, wrong for ten. A limit can let through as many times its number as there are copies, and a restart starts it again ([more](../security/SECURITY-AND-PRIVACY.md#whom-a-limit-counts)) |
| Marks of sent order emails are in a folder of one server | Right while both copies run on one server. More servers need Medusa's mark, M13 in [the requests](REQUESTS-TO-TEAMS.md). Order emails are off |
| Cloudflare's networks are written in `src/lib/visitor-address.ts` | When Cloudflare adds one, visitors who come through it to a shop without an edge key share one count, until it is added |
| The rules for a shop record are written twice: in `src/settings/`, and as fields in `dashboard/src/shops.ts` | A new setting must be added in both. `dashboard/tests/settings.test.ts` fails when one side misses it, or has other choices or limits. Settings that only the server's file may set are listed there with the reason |
| Each published change checks the whole list of shops once for every shop (`merge` in `src/lib/published.ts`) | 0.4 seconds with 100 shops and 5.3 with 400, measured on a test machine on 25 December 2026. The app answers nobody meanwhile |
| The whole list of products is read into memory | Measured with made-up products: quick to 10,000, about a quarter of a second for a whole list at 50,000, while everybody else waits ([the numbers](../architecture/PHONES-SPEED-PICTURES.md#with-many-products)). What reading 50,000 costs Medusa is **UNKNOWN** |
| Fixed ports in the browser suites | They can't run at the same time on one machine |
| Two lock files with packages that must match | Easy to update only one |
| No tool for style | Differences come up in review |
| A test database's file is in git's history | Harmless, looked through in PR 54. History is not rewritten for it |

## Risks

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
