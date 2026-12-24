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
| Lists sort and filter by the public price | A business with its own prices sees them out of order | Accepted for now | Catalogue |
| A basket filled before sign-in shows public prices until the address is saved | Surprise, never a wrong charge | Accepted for now | Sign-in |
| A guest who lost the private link can't find the order again | They must contact staff | M10 in [the requests](REQUESTS-TO-TEAMS.md) | Medusa's team |
| An order made as a guest can't be added to an account | The customer doesn't find it there | Not planned | Sign-in |
| The page can't say that goods are used, what fits which vehicle, or a price for one kilo or litre | Such goods should not be sold here yet | [What our shop lacks](../architecture/PRODUCT-KINDS.md#what-our-shop-lacks) | PIM and Bridge first, then catalogue |
| Search knows no synonyms | "Spanner" doesn't find "wrench" | A list from the PIM | Catalogue |
| Some product texts have a heading with nothing under it | Looks unfinished. It comes from the old shop's data | Repair in the PIM | PIM |
| After a crash of Docker, the shop doesn't start again by itself (`restart: unless-stopped`) | The shop stays down until somebody starts it. An orderly restart is fine | Decide on `always` after the opening ([tests](../operations/STORAGE.md#what-we-measured)) | Hosting |
| French words were written by a machine | Wrong or odd sentences | A French speaker | Owner |

## Debt

| What | Why it matters |
|---|---|
| `REQUESTS-TO-TEAMS.md` holds requests, answers and dates in long table cells | Hard to read and easy to collide on. When the shop is open, close it and keep open items as issues |
| Limits and kept answers live in each copy's memory | Right for two copies, wrong for ten |
| The rules for a shop record are written twice: in `src/settings/`, and as fields in `dashboard/src/shops.ts` | A new setting must be added in both. The dashboard checks its record against the shop's rules before it publishes |
| The whole list of products is read into memory | Tried with 3,800 products. **UNKNOWN** beyond that |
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
