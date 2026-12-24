# Launch status: storefront, for 28 December 2026

**Last updated: 24 Dec 2026, 19:20 Ghana time (UTC).** Other teams' repositories last read: 24 Dec, 19:19.

**Live copy:** [on the status branch](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/LAUNCH-STATUS.md). The aim is to renew it about every 15 minutes and read the other teams' repositories about every 30 minutes, through the launch. If the time above is much older than that, a round was missed. **A copy** is written to the owner's local folder at each round, as `docs/status/LAUNCH-STATUS-LIVE.md`; when that computer is off, the copy is older and is renewed at the next round that reaches it.

Status words: planned, built, merged, deployed, tested, accepted, production-ready.

## Readiness

**The CETECH shop opens on Monday 28 December, the same day as Matlao.** The owner decided this on 24 December at 17:22, by [Medusa's note](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116). Consolidated Businesses and CETECH Ghana should both be ready to sell there by then. The scope stays: full retail, quantity (bulk) prices, online checkout and orders, at `cetechbpa.com/intl`.

**Changed on 24 December, 01:09: the owner wants the CETECH shop itself open**, first by 26 December. Earlier versions of this page said there was no store to launch and that we needed nothing from other teams. **That is no longer true.**

**Other teams: please read [what the CETECH shop needs from you](../plan/REQUESTS-TO-TEAMS.md)**, one section for each team, and answer in your own status file. Matlao's launch and the production queue keep their place.

**Not ready yet.** The shop runs on staging, with checkout in Paystack's test mode and sign-in. It is not on production. **What decides 28 December:** the owner's choice of our production server; counted and approved products; the real Paystack key; ERPNext's last production update; and one real order from end to end.

| Part | State |
|---|---|
| The CETECH shop's code | **On staging:** `f0a639d` (seen 19:19), at `staging-intl.cetechbpa.com/intl` (checked by us at 10:22, on `3836cdf`: the country page, home, lists, search and basket pages answer, with products from staging Medusa). `main` is at `93942e7`. **Not on production.** The build thread reports every test passing on `db4f37b`: 125 unit, 40 web, 13 speed, 10 search, 8 catalogue, and 5 whole-order tests on CETECH Medusa's real code (`76cb4ba`) with a pretend Paystack, where a CETECH payment returns to CETECH's own address. **Not tested:** the real Paystack, a whole order on staging, load with orders in it, screen readers. Payment is open on staging only, in test mode |
| Quantity prices in Medusa | **Tested on our own machine** (reported by the build thread) against CETECH Medusa's code (`6a3b246`): 1, 10 and 50 pieces were charged at three prices. Not tested on staging |
| Requests to the other teams | **Written and merged** (PR 12). Seen by Medusa, AccessLobby, Matlao, the Delivery Engine and, from their work, ERPNext and the Bridge. M1, M2 and M3 are on staging; the other A items are not |
| Repository basics: rules, checks, this status file | **Merged** (PR 1, `9793bfa`). Checks green |

## What this repository owns

A storefront platform, **on the owner's word of 23 Dec**: one Next.js app that serves many brands on their own domains, subdomains or paths, set up from an operator dashboard without code changes. The first shop is meant to be hosted at `intl.cetechbpa.com` (closed to the public) and reached by shoppers at `cetechbpa.com/intl`; we expect it to use Medusa's sales channel "CETECH Next.js shop". This repository does not own Matlao's shop, Medusa, ERPNext, the PIM, the Bridge or AccessLobby.

## Completed

| What | Evidence |
|---|---|
| All launch repositories and their live status files read | List below |
| Repository started | `main`, first commit `f8493e2`, 23 Dec |
| Rules, public-safety check with tests, reader for the other teams' status | [PR 1](https://github.com/WB-DevWorld/Complicated-Storefront/pull/1), `9793bfa`. Merged with green checks; 3 of 3 tests pass; the reader reached all seven repositories |
| The purpose recorded in the README, the rules and here | [PR 2](https://github.com/WB-DevWorld/Complicated-Storefront/pull/2), `8f21806`. Merged 23:02 with green checks |
| Lessons from eight teams (their PRs 3 to 10) read and put together | [PR 11](https://github.com/WB-DevWorld/Complicated-Storefront/pull/11), `512963b`. Merged 24 Dec 00:21 with green checks. Their claims are not checked one by one |
| Requests to every team, with dates | [PR 12](https://github.com/WB-DevWorld/Complicated-Storefront/pull/12), `c92f156`, merged 24 Dec 01:17 |
| The shop's first version: countries, quantity prices, basket, checkout, orders | [PR 14](https://github.com/WB-DevWorld/Complicated-Storefront/pull/14), `762dfd6`. Merged; on staging; what was not tested is listed above |
| Categories, filters, sorting, a content security policy and a limit on form posts | [PR 15](https://github.com/WB-DevWorld/Complicated-Storefront/pull/15), `cd3d4f8`. Merged; on staging. The build thread reports 36 unit and 16 web tests passed, and lists and search tried against CETECH Medusa's code on a local machine |
| Search and AI visibility: metadata, structured data, sitemaps | [PR 16](https://github.com/WB-DevWorld/Complicated-Storefront/pull/16), `d136b52`. Merged 01:58; on staging |
| Pictures, installable offline app, speed checks | [PR 17](https://github.com/WB-DevWorld/Complicated-Storefront/pull/17), `010f13e`. Merged 02:03; on staging |
| Shop pages: home, categories, search, filters, product page | [PR 21](https://github.com/WB-DevWorld/Complicated-Storefront/pull/21), `8feae44`. Merged; on staging |
| Payments kept safe when the basket changes; test orders on the real Medusa code | [PR 18](https://github.com/WB-DevWorld/Complicated-Storefront/pull/18), `2876689`. Merged; on staging |
| Sign-in with AccessLobby, accounts and order history, **switched off** | [PR 20](https://github.com/WB-DevWorld/Complicated-Storefront/pull/20), `989a1a7`. Merged; on staging. AccessLobby's team tested sign-in locally; not tested on staging |
| Many sizes at once, the real delivery choices with the bus station, products in stock first | [PR 24](https://github.com/WB-DevWorld/Complicated-Storefront/pull/24), `90ee156`. Merged; on staging |
| Published settings taken from a dashboard without a restart; a shop's own notice, links and pages | [PR 25](https://github.com/WB-DevWorld/Complicated-Storefront/pull/25), `74fc2ed`. Merged; on staging |
| Carry on when a product leaves the shop during payment; tests against Medusa's return address for each shop | [PR 28](https://github.com/WB-DevWorld/Complicated-Storefront/pull/28), `db4f37b`. Merged; on staging |
| Account link in the header | [PR 26](https://github.com/WB-DevWorld/Complicated-Storefront/pull/26), `57e8356`. Merged; on staging |
| New sign-in settings without a restart | [PR 30](https://github.com/WB-DevWorld/Complicated-Storefront/pull/30), `1872238`. Merged; on staging |
| Shop: several sizes in one order form, and checks | PRs 32, 33 and 34, merged 03:25 to 03:30 (`5bd13d2`, `e95467c`, `1203df3`): order several sizes at once, fairer speed marks, and older checks stop when a newer push replaces them |
| Shop: languages in search | PR 31, merged 03:33 (`6cfb766`): search engines are told which languages a staff-written page exists in |
| Shop: releases and the `/intl` switch | PR 27, merged 03:34 (`94e2baa`): images, staging and production releases. The first staging release is prepared (24 Dec 04:11, commit `94e2baa`): images published, rehearsal passed, branch `deploy-staging` made. That release was not online yet |
| Shop: sign-in test and release order | PRs 35 (`435666d`) and 36 (`242b265`), merged by 04:07: the live sign-in test can place an order on a test Medusa; only the newest checked commit is released |
| Operator dashboard | PR 29, merged 03:38 (`dca8df2`). **Not online** |
| Shop: order tests on Medusa 2.24.3, and an hourly check of the online shops | PR 37 (`9dd1007`) and PR 38 (`8ef4224`), merged 08:14 and 08:15 |
| Shop: approved search texts, and packs of several pieces | PR 39 (`fafc263`), merged 08:17, and PR 42 (`1a2882c`), merged 08:22. Tested with samples, not with real Bridge data |
| Shop: saved addresses, sign-in for guests at checkout, orders kept in the account | PR 43 (`cf5404a`), merged 08:22. Sign-in is still switched off |
| Shop: accessibility check (WCAG 2.2 AA) and an order by keyboard alone, on every change | PR 41 (`d5deadf`), merged 08:22. Screen readers are not tested |
| Operator dashboard: releases to staging | PR 40 (`e9e84d4`), merged 08:22. No public address, **not online** |
| Shop: each shop can choose its design | PR 45 (`fe4bfd1`), merged 08:28 |
| Runbook: the order of steps when sign-in is switched on | PR 47 (`d6b2e7e`), merged 08:29 |
| Shop: tests in the iPhone's engine, and fitting the server's memory | PR 46 (`69cf0db`), merged 08:31. Not tested on real phones |
| Shop: search by brand, code, plurals and small slips | PR 49 (`57c152d`), merged 08:33 |
| Dashboard: staff upload pictures and arrange a shop's front page | PR 48 (`8f9e36e`), merged 08:38. **Not online** |
| Shop designs: bookshop and furniture, chosen in the dashboard | PR 50 (`955fccd`) and PR 53 (`e4a65aa`), merged 08:39 and 08:44. CETECH keeps its present design. Not tested with real products |
| Repository: a test database file taken out, and a check that stops such files | PR 54 (`9571d8f`), merged 08:42 |
| Shop: the right seller, ERPNext's own exchange rate, and selling abroad only what may be sent | PR 44 (`f1ee3d4`), merged 08:53. Tested with made-up data in the Bridge's form. Quantity prices in that form are tested on CETECH Medusa's real code |
| Dashboard: a test that changes a design from draft to published shop | PR 56 (`610330c`), merged 08:54 |
| Shop: sales channels in the shop records | PR 58 (`0582b35`), merged 09:04 |
| Shop: an approved business customer's own prices | PR 60 (`70b3a40`), merged 09:09. Tested on CETECH Medusa's real code. Shows nothing until sign-in is on and a group has prices |
| Shop design: electronics | PR 55 (`93afb0d`), merged 09:09 |
| Shop: tells customers of the earlier shop where their old orders are | PR 59 (`036837b`), merged 09:16 |
| Shop: buying from lists, search while typing, saving and comparing | PR 57 (`6662a86`), merged 09:33 |
| Shop design: the bookshop's front page | PR 61 (`e7ed993`), merged 09:35, and PR 67 (`e87d50c`), merged 09:47 |
| Repository: a steadier accessibility check; who approves trade customers | PR 63 (`84147fd`), merged 09:37, and PR 62 (`3836cdf`, documents), merged 09:38 |
| Shop: brand pages, live facts on lists, search settings for staff | PR 65 (`6be5b9b`), merged 09:51 |
| Shop: quick order from a pasted list | PR 66 (`a23b7ca`), merged 09:57 |
| Shop design: a store's front for the first design | PR 64 (`5cc54e8`), merged 09:58 |
| Shop: pictures, steps and a summary in the basket and checkout | PR 71 (`ea10edc`), merged 10:03, checks green |
| **The shop is online on staging** | [staging-intl.cetechbpa.com/intl](https://staging-intl.cetechbpa.com/intl), release `3836cdf`, first seen by the hosting thread at 10:16. Payment and sign-in are off |
| Shop design: stock, product code and a quantity box on the first design's cards | PR 73 (`4cfdd16`), merged 10:13 |
| Knowledge index, documentation rules and lessons learned | PR 78 (`540bbdc`), merged 10:30 |
| Shop design: bloom, for beauty and care | PR 52 (`d25ad62`), merged 10:41 |
| Repository: staging checked by its own rules | PR 79 (`9a01d35`), merged 10:43 |
| Shop: a business can ask for trade prices, **switched off** | PR 76 (`8b85838`), merged 10:50. Tested only against a stand-in for the Bridge |
| Load test on staging | 10:45 to 10:46, up to 50 pretend visitors, browsing only: 244 pages, no errors; half within 0.19 s, 95% within 0.31 s, the slowest 0.74 s (our hosting thread's figures, as Medusa's page records them). Orders and payment were not part of it |
| Shop: pictures kept for offline use, quicker worker fixes, a tab icon | PR 80 (`d3e6ca6`), merged 11:00 |
| Shop design: pottery, and an accessibility check of every design | PR 51 (`243617b`), merged 11:43 |
| Repository: only the checks a change needs | PR 87 (`b34eba5`), merged 11:48. It shortens GitHub's queue |
| Project documents: architecture, operations, security, standards, plans | PR 81 (`292daf3`), merged 12:15 |
| Shop: articles, customer reviews and newsletter sign-up, **all switched off** | PRs 72, 75 and 74, merged together 12:17 (`4e32144`). No real newsletter email has been sent |
| Repository: the live sign-in test can visit a hosted shop; the newsletter in the documents | PR 90 (`187bb86`), merged 12:22, and PR 93 (`4f805d3`), merged 12:24 |
| Sign-in test against AccessLobby's staging | **Passed**, 15 of 15, at 12:31, from our own machine with a stand-in for orders. Not tested yet: the hosted staging shop, and orders on the real staging Medusa |
| Shop: what has no price is never sold | PR 88 (`29c3e55`), merged 12:34 |
| Shop: checkout opened for staging, with Paystack's test payments | PR 89 (`9232d06`), merged 12:43. **On staging since 13:26.** The hosting thread walked it at 13:33 up to Paystack's page, and the total added up. A completed payment, the return to the shop and the order are **not tested yet** |
| Shop: sign-in turned on for the staging shop | PR 95 (`f1b9658`), merged 12:58. **On staging**, seen 14:13: the account page sends people to sign in |
| Shop: all six designs rebuilt close to their examples | PR 83 (`4483d62`), merged 13:13, with PRs 68, 69, 84, 85, 86 and 94 in it. Tested on our own machine in every design. **On staging**, seen 14:13; not tested on real phones or with a screen reader user |
| Repository: a practice run for going back on staging; this page's copy on `main` | PR 97 (`ebf1d9a`), merged 13:09, and PR 91 (`fc8de57`), merged 13:03. The practice ran later, see below |
| Shop: staff write short promises, category pictures and search texts | PR 70 (`c3353ef`), merged 14:03. **On staging** since about 16:20 |
| Plan: independent themes, the decision and how to build them | PR 102 (`d891b3b`), merged 14:13. Documents only |
| Sign-in test on the hosted staging shop | **Passed**, 11 of 11, at 14:13 on `4483d62`, by the test thread ([result](https://github.com/WB-DevWorld/Complicated-Storefront/pull/20)). Not tested: an order by a signed-in person |
| Shop: bloom and bookshop designs fitted to reviews and articles; a correct "email is taken" message | PRs 99 (`d632d23`), 100 (`38c073c`) and 104 (`f510ccf`), merged 14:13 to 14:20. **On staging** since about 16:20 |
| Practice: staging put back to the release before | Done after 14:14, by the hosting thread: the earlier version was back in 13 seconds, against a limit of 10 minutes. Staging is on the newest again, seen 14:38 |
| Documents: why the signed-in order test can't run from the cloud | PR 98 (`b84b0fa`), merged 14:24 |
| Repository: a steadier dashboard test | PR 108 (`2665b83`), merged 14:50 |
| Shop and repository: failed pages are logged, the last good database copies are kept, document changes no longer hold up releases | PR 106 (`dc9d4c7`), merged 15:26. **On staging** since about 16:20 |
| Shop: the maker's name in the furniture design; delivery cost and time on the product page | PRs 101 (`4823918`), merged 15:54, and 110 (`1a8b8c9`), merged 15:58. **On staging,** seen 17:41 |
| Shop: the bookshop design's promises on pale tiles | PR 113 (`1476bcb`), merged 16:08. **On staging,** seen 17:41 |
| Shop: basket and checkout rebuilt; the order's language; an order email, switched off | PR 105 (`df9dfa2`), merged 16:33. **On staging,** seen 17:26. Medusa is told ([issue 67](https://github.com/WB-DevWorld/CETECH_Medusa/issues/67)) |
| Shop: orders and saved addresses in the staging shop's accounts | PR 119 (`315496b`), merged 16:51. **On staging,** seen 17:41. An order by a signed-in person is not tested yet |
| Shop: small faults in all designs; the staging shop filled with contact details and a front page; the menu opens without categories | PR 111 (`f0a639d`), merged 16:53. **On staging,** seen 17:41 |
| Shop: one basket for two sellers, delivery paid to the rider, discounts shown | PR 122 (`02d10e1`), merged 17:46, all checks passed. Not on staging yet |
| Repository: a green version can be released to staging by hand | PR 118 (`6387a81`), merged by 17:48. Not used yet |
| Shop: live price lists by category, brand and size; a private link for a guest to follow an order | PRs 82 (`d19433e`) and 109 (`5967da5`), merged 18:07. Not on staging yet |
| Shop: the owner sets in the dashboard how customers pay for delivery; the basket's sum in the furniture design's header | PRs 126 (`b3afd11`), merged 18:13, and 127 (`eb3c551`), merged 18:10. Not on staging yet |
| Shop: the product page gets its facts apart from the design, the first step towards independent themes | PR 116 (`30b9e96`), merged 18:03. Not on staging yet. Nothing a customer sees changes |
| Shop: counting page views in our own statistics | PR 115 (`23d6fa1`), merged 18:11. Off for every shop |
| Shop and plan: what every kind of product needs on its page, yes-or-no facts shown; the plan pages brought up to date | PRs 125 (`dcecc62`), merged 18:27, and 129 (`14d5b2f`), merged 18:16. Not on staging yet |
| Email links keep working behind Cloudflare; the record on every kind of product finished | PRs [130](https://github.com/WB-DevWorld/Complicated-Storefront/pull/130) (`520d3d1`), merged 18:33, and [133](https://github.com/WB-DevWorld/Complicated-Storefront/pull/133) (`7a65643`), merged 18:31. Not on staging yet |
| A product's name is said once when its only size has the same name | PR [135](https://github.com/WB-DevWorld/Complicated-Storefront/pull/135) (`93942e7`), merged 19:06. Not on staging yet |
| Update routine set up | A reminder about every 15 minutes, each one setting the next, with an hourly backup that restarts it if a round is missed. The first round ran by itself at 22:52 |

## In progress

| What | State |
|---|---|
| Putting the shop online | Staging runs `f0a639d` (seen 19:19): checkout in Paystack's test mode, sign-in and the six new designs. The hosting thread walked it at 16:20, on phone and desktop, up to Paystack's page. The owner is asked for one test order there. Production needs the same set-up and the owner's yes; steps in `docs/runbooks/HOSTING.md` |
| Documents; small fixes in the designs; server disk report | [PR 103](https://github.com/WB-DevWorld/Complicated-Storefront/pull/103), open |
| The live order test pays only with manual Mobile Money; delivery cost in the basket | PRs [120](https://github.com/WB-DevWorld/Complicated-Storefront/pull/120) and [123](https://github.com/WB-DevWorld/Complicated-Storefront/pull/123), open |
| A seventh design, Atlas; settings of its own for each theme; the furniture and bookshop designs closer to their examples | PRs [131](https://github.com/WB-DevWorld/Complicated-Storefront/pull/131), [128](https://github.com/WB-DevWorld/Complicated-Storefront/pull/128), [132](https://github.com/WB-DevWorld/Complicated-Storefront/pull/132) and [134](https://github.com/WB-DevWorld/Complicated-Storefront/pull/134), open |
| Product pages of their own for the pottery and electronics designs; more of the makeup design's pages; the dashboard clearer; visits counted in the staging shop | PRs [139](https://github.com/WB-DevWorld/Complicated-Storefront/pull/139), [138](https://github.com/WB-DevWorld/Complicated-Storefront/pull/138), [136](https://github.com/WB-DevWorld/Complicated-Storefront/pull/136), [137](https://github.com/WB-DevWorld/Complicated-Storefront/pull/137) and [140](https://github.com/WB-DevWorld/Complicated-Storefront/pull/140), open |
| Links to the delivery, returns, privacy and contact pages; counting the way from visit to order without personal data | PRs [107](https://github.com/WB-DevWorld/Complicated-Storefront/pull/107) and [112](https://github.com/WB-DevWorld/Complicated-Storefront/pull/112), open. The counting is off for every shop |
| Two sellers on our shop, Consolidated Businesses and CETECH Ghana | Our part is merged (PR 122). Next: staging runs it, expected tonight after the hosting update; then Medusa adds CETECH Ghana to our channel there |
| Everything the product page needs, field by field | A table of 75 rows with source, field and owner ([issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121)). ERPNext is asked for its rows ([issue 154](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/154), 16:28). **Both teams have answered their rows** (Medusa 16:32, ERPNext 16:42). The Bridge built and merged most new fields by 17:37, switched off, in no release yet. **They come after the opening:** Matlao's team agreed (17:51), once it has checked them on staging |
| Orders and saved addresses in a customer's account | Needs a key on the staging server, from the owner. Then a signed-in order is tested on staging. Sign-in on production waits for the production shop |
| Getting the requests to the teams | Posted as issues in the ERPNext, PIM, Bridge and Delivery Engine repositories and as a comment on Matlao's launch issue (24 Dec 02:18); messages sent to Medusa and AccessLobby |

## Outstanding

Dates are the ones in our requests, Ghana time.

The teams' order for both shops, proposed by Medusa and agreed by ERPNext ([Medusa issue 52](https://github.com/WB-DevWorld/CETECH_Medusa/issues/52)). The owner still has to confirm it to ERPNext.

| By | What |
|---|---|
| 25 and 26 Dec | Real costs filled in, products approved, the remaining practice orders on staging. No more changes at ERPNext from Saturday |
| 27 Dec, morning | ERPNext's last production update, with a pause of about 20 minutes. Then products, prices, stock and tax lines go to production Medusa |
| 28 Dec, morning | One practice order in each shop, read into ERPNext and refunded. Then the live Paystack key and the opening, each on the owner's word |
| 24 Dec, 18:00 | The other teams' **A** items on staging, or the reason they can't be |
| Before 28 Dec, day to be named | The **A** items on production. ERPNext updates production once, just before the opening, and asks for the opening day at least one day ahead ([its note](https://github.com/WB-DevWorld/CETECH_Medusa/issues/52#issuecomment-8040537020), 17:07). Everything is to be finished and tested on staging first |
| 27 Dec, by ERPNext's answer | Opening products approved and sent. Possible for part of them, not promised: people must count them and give their cost, and approve the pages |
| After that update | One real, small order from end to end, then refunded. No order that ERPNext should see is placed on production before it |
| 27 Dec, in the evening (our proposal) | The owner's go or no-go. Anything unproven stays switched off, country by country |

On our side: a server with the name `intl.cetechbpa.com`, the `/intl` route, tests on staging, and protection for `main` (a repository setting).

## Next steps

1. Complete one Paystack test payment on staging, and see the return to our shop.
2. See that order in staging Medusa.
3. ERPNext prepares a practice product with two price steps for our staging channel ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116), 13:54). The owner said yes (by its page, 15:53), and it is being made. When the prices are there, we test them up to our basket.
4. Merge the open pull requests as their checks pass.
5. An order by a signed-in person on the hosted staging shop, once the key is on the server.
6. ~~The bus station line~~: right as we send it, the Delivery Engine answered at 18:19 ([issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285)). It gave us five delivery checks for staging, which we run with the test there.

## Decisions

The owner's, newest first. The reasons are in the linked documents.

| When | Decision |
|---|---|
| 24 Dec 19:00 | The owner asks all teams for a debate about the best product information and commerce architecture for the next 10 to 20 years, on GitHub, with a decision record for each major decision. It is open in [issue 141](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141). It changes no code before the opening |
| 24 Dec 17:55 and 18:07 | Returns on this shop: within **14 days** of receiving the goods, for now, with the full price refunded less the cost of return shipping, when the goods meet the conditions ([issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121)). What happens with faulty or wrong goods is still open |
| 24 Dec 17:47 | **Not yet:** the production server for our shop stays undecided for now |
| 24 Dec 17:22 | **The CETECH shop opens on Monday 28 December, the same day as Matlao,** with both companies ready to sell (by Medusa's team, [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116)) |
| 24 Dec, by 17:15 | Consolidated Businesses first sells 21 of its Matlao products on this shop; eight beauty and fashion products stay on Matlao only (by ERPNext's team, [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116)) |
| 24 Dec 17:07 | ERPNext production gets one update with everything in it, just before the opening, and none before (by ERPNext's page and [its note](https://github.com/WB-DevWorld/CETECH_Medusa/issues/52#issuecomment-8040537020)) |
| 24 Dec 16:56 | Replaced at 17:55. Returns on this shop: within 72 hours of receiving the item, for now ([issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121), by Medusa's team). What happens with faulty goods is being asked |
| 24 Dec 16:08 | Yes to one practice product with two price steps on staging, to test bulk prices |
| 24 Dec 16:01 | The ranking of the opening products is approved, and all CETECH products are released for sale in batches of 50, so that staff can prepare each one. ERPNext is told ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116)) |
| 24 Dec 15:52 | Yes to switching on our sign-in on production (by AccessLobby's page) |
| 24 Dec 15:45 | Consolidated Businesses and CETECH Ghana should both be ready to sell this shop's first orders (by Medusa's team; ERPNext is confirming it) |
| 24 Dec 10:13 | A pack costs what the same number of single pieces costs, quantity price included (reported to us by the Bridge team; its PR 95 is merged, switched off) |
| 24 Dec 10:10 | Merge each finished, tested piece at once. Keep this record on GitHub and in the owner's local folder, both the same |
| 24 Dec 09:47 | Build articles, newsletter sign-up and star ratings now |
| 24 Dec 09:16 | CETECH's sales team approves a business for trade prices, in ERPNext |
| 24 Dec 02:20 | Quantity prices may go out before Matlao's launch, for the CETECH shop only |
| 24 Dec 02:16 | Build, merge and deploy what does not need the owner; talk to the other teams on GitHub |
| 24 Dec 02:03 | Customers sign in through AccessLobby, wanted for the opening |
| 24 Dec 01:09 | The CETECH shop opens by 26 December with full retail, quantity prices, online checkout and orders. Each country has its own version; dollar prices outside Ghana |
| 23 Dec 22:58 | Shoppers use `cetechbpa.com/intl` |
| 23 Dec 22:48 | One platform for many brands, set up from a dashboard; no brand fixed in the code |

## Blocked: needs the owner

**Before Ghana can open**

1. ~~Accept a later opening~~: Monday 28 December, decided at 17:22. **First now: our production server.** The owner was asked again and said "not yet" at 17:47. Without it the shop can't open, and CETECH Ghana's products can't be sent.
2. ~~Choose the first products~~: the owner approved our ranking at 16:01. ERPNext answered at 16:05 and 16:09 ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116)): all 25 codes are right, and the pages of eight products are finished. **Those eight wait only for a stock count and a person's approval;** the louvre frame, the fufu machine, the knapsack sprayer and the grass trimmer are the closest. They are planned as CETECH Ghana's goods. No date for staging yet. **The pages of the fufu machine and the knapsack sprayer are ready to load on production and wait for the owner's yes** ([issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121), 16:42). Medusa asks the owner (16:26) to approve adding CETECH Ghana to our sales channel on production.
3. Say which account receives CETECH Ghana's sales.
4. For production: the address `intl.cetechbpa.com`, the service on the production servers and the `/intl` route on `cetechbpa.com` (W1 to W3; [steps](../runbooks/HOSTING.md)). Staging is done (24 Dec, 10:16).
5. Put the live Paystack key on production Medusa, and set our payment return address there (M1).
6. The Bridge's quantity prices ([PR 85](https://github.com/WB-DevWorld/cetech_commerce_bridge/pull/85)) are merged there, so its code needs no approval now. Its team may still ask before it switches them on for our shop on production.
7. The first CETECH products approved with prices and stock.
8. **Confirm the Ghana delivery prices for our shop by Saturday 26 December, 18:00** (D1; the Delivery Engine has asked the owner, [issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285)). We work with Matlao's prices until then.
9. Confirm the CETECH store's pickup address, which Medusa now has ready but does not use on production yet.

**Does not hold up Ghana**

10. How customers outside Ghana pay: dollar price with the card charged in cedis, or wait for a dollar account.
11. The first countries, carrier and prices for delivery abroad (D2).
12. ~~Sign-in on production~~: active on production since about 16:02, by AccessLobby's page. It is of use once our shop is on production.
13. Protection for `main`.

**We started with these; the owner can change them:** Ghana delivery prices are the same as Matlao's, and Matlao has no quantity prices for now.

## Dependencies

Every item, with the reason and how we know it is done, is in [the requests](../plan/REQUESTS-TO-TEAMS.md). After the launch: trade prices for business customers (T1 to T8), asked 24 Dec 09:00 of [ERPNext](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/129), the [Bridge](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/92), [Medusa](https://github.com/WB-DevWorld/CETECH_Medusa/issues/64) and [AccessLobby](https://github.com/WB-DevWorld/AccessLobby/issues/356). ERPNext and the Bridge agreed on 24 Dec at 09:24, without a date, and gave us the fields for a business's request. AccessLobby answered T8 (read 10:02): a business and a role are facts, never an approval; its ID never changes; the version we need is on staging only. Medusa built its part (T5) and tested it on its own machine; it goes to staging after its shop has opened. T6 and T7 are not built. **A** is needed before Ghana can open, **B** before customers outside Ghana can pay, **C** does not hold the opening up.

| Team | A items | B and C items | Answer seen |
|---|---|---|---|
| ERPNext | E1 products with price and stock, E2 quantity prices, E3 the selling company | E4 to E6: dollar company, its stock, exchange rate; E7 a daily report of sales, costs, profit and low stock (asked 24 Dec 19:22, for after the opening) | **Answered 24 Dec 02:20** in [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116): **not by 26 December.** CETECH Ghana sells in cedis and a new company in dollars, one seller for each currency. Missing: the first products chosen, approved and counted, quantity prices entered, the account that receives the sales. Staging tests of our shop from **28 December, a target**. The fields for the seller, the daily rate, specifications and search words are agreed in outline, not final |
| PIM | P1 a sales surface for the shop, P2 names, descriptions, pictures | P3 to P5 | **Answered 24 Dec 02:20** in [issue 97](https://github.com/WB-DevWorld/cetech_pim/issues/97): not by 26 December. Approval starts once the owner has chosen the first products. They will not be Matlao's launch products |
| Bridge | B1 send quantity prices, B2 the shop's channel and products, B3 its orders tagged | B4 to B7 | **Answered** in [issue 84](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/84): not by 26 December, no date yet. Quantity prices now have their own change ([PR 85](https://github.com/WB-DevWorld/cetech_commerce_bridge/pull/85), merged by its team, switched off, not on staging yet, not tried on a real Medusa; a product that is also sold on Matlao gets no quantity prices in either shop). Dollar orders, the day's rate and product facts ([PR 83](https://github.com/WB-DevWorld/cetech_commerce_bridge/pull/83)) are merged too, and several sellers for one product (PR 88), also off. They are in Bridge 0.24.0, released for staging only. **Its team keeps staging on 0.23.0 until the production update is done, so we can't test real quantity prices there before that update.** Its team gave us the exact form of the data (08:24), and our shop passes a test with it on a local Medusa. Quantity prices are switched on shop by shop, so Matlao gets none. The owner agreed at 02:20 that quantity prices may go out before Matlao's launch, for our shop only; its team is checking what that changes. Our channel's staging line exists, without a sales surface; order tagging is built, not tested with our channel |
| Medusa | M1 a Paystack return address for each channel, M2 a payment label for each channel, M3 the channel's keys, M4 the selling company on it | M5 to M7 | **M1 and M2 are on Medusa staging** (its team, 03:08; staging reported `d710b04` when we looked at 03:25; [PR 49](https://github.com/WB-DevWorld/CETECH_Medusa/pull/49), `76cb4ba`). Our staging return address is entered since about 11:25, by its team. Both are on production too since 09:49, by its page; our shop's payments stay off there. **M7** (customer sign-in, [PR 57](https://github.com/WB-DevWorld/CETECH_Medusa/pull/57)) is merged, not switched on. M3: the key should already exist. M4: the channel is still on Consolidated Businesses. **M5 and M6 can't be done by our dates.** **M9, new 24 Dec 10:03:** nothing sends our customers a message when an order is placed, paid, sent or cancelled; asked in [issue 67](https://github.com/WB-DevWorld/CETECH_Medusa/issues/67). **Answered 12:05:** Medusa is the right place, but not before our opening, and there is no date. **M8** (packs): accepted, not built. Production also needs products and the live Paystack key |
| AccessLobby | None: customers can order as guests on the first day | L1 a registration, L2 the DNS proof | **Answered.** A registration under `cetechbpa.com/intl` is possible, and sign-in is now an aim for 26 December, not a promise. **Active on staging since about 12:10**, by its page, and ready for our test. **Our first test passed at 12:31.** Production is filed and the owner has approved the request, by AccessLobby's page. It is switched on only after sign-in also passes on the hosted staging shop, with a separate yes. Guest orders do not depend on it |
| Delivery Engine and Delivery HQ | D1 confirm today's Ghana delivery prices for this shop | D2, D3 | **Answered** ([their answers](../plan/DELIVERY-ANSWERS.md), PR 19). D1: the choices show on our channel at the right prices, tested on a local Medusa; we start with the same prices as Matlao, unless the owner says otherwise. D2 is a proposal, D3 a draft. Three small questions back in [issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285) |
| Whoever runs `cetechbpa.com` | W1 the `/intl` route, W2 no page caching there, W3 a server and DNS name | None | None yet |

## What other teams need from us

Looked for at each 30-minute reading. If you need something, write it in your own status file with the name "Complicated-Storefront", or in an issue there.

| Team | What | Where it stands |
|---|---|---|
| Medusa | Our staging return address answering, so it can run a Paystack test payment | Done: the address is entered on staging and Paystack's test page opened from our channel at 11:24, by its team. Our checkout is open on staging since 13:26; a completed payment is next |
| AccessLobby | The staging sign-in test and its result | Done: both tests passed (12:31 and 14:13). Installs may go on. We write on PR 20 before a signed-in order is tested. **For Medusa:** nothing of ours needs your staging kept still |
| AccessLobby, Matlao, ERPNext | One plan for the shared staging server's disk ([AccessLobby issue 367](https://github.com/WB-DevWorld/AccessLobby/issues/367)). They found a fault in our clean-up tool ([PR 103](https://github.com/WB-DevWorld/Complicated-Storefront/pull/103)): it could choose the way back for removal | Our tool is installed nowhere, and its cleaning is off. The fault and the plan are with the thread that owns the tool, which answers there. Our images are built on GitHub, so nothing of ours builds on that server. It had about 9.5 GB free at 14:45, by AccessLobby's page, and the teams hold back builds there that can wait |
| ERPNext | Its staging update waits for our test (until 13:25) | Told 13:20 in [issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116): don't wait, the test did not run and nothing of ours uses its staging |
| AccessLobby | Our two backup loops could delete the last good copy if backups failed for two weeks | Its finding of 13:42 on [PR 20](https://github.com/WB-DevWorld/Complicated-Storefront/pull/20), by reading the code. Neither runs on a server yet. Fixed by us, merged 15:26 ([PR 106](https://github.com/WB-DevWorld/Complicated-Storefront/pull/106)) |
| Medusa | Two answers for finding a guest's order by number and phone, after the opening ([issue 76](https://github.com/WB-DevWorld/CETECH_Medusa/issues/76)): do we agree that our server signs the request, and does our checkout send a phone number for pickup too? | Answered 14:59: yes to both. Medusa has built it (15:18); it goes to staging after its opening, and our form follows |
| ERPNext | Names for a product's key features, and how we read a sale price, both for after the opening ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116)) | Answered 15:13: yes to both, with two limits. No sale on our products until Medusa can hold it to one shop, and one price in a sale list, without quantity steps. ERPNext has built both (15:32), switched off |
| AccessLobby | No deployment through the older production Dokploy from 18:40 until its update is finished | **Held since 17:47 UTC,** earlier than planned, until AccessLobby reports the update finished and our signed-in test order of tonight is over. Staging stays on `f0a639d` until then. By our documents our staging runs through the other Dokploy; we hold to be safe. Nothing of ours runs in production |
| Medusa | Before the opening: show one company's delivery choices, and take the seller's name from the basket line ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116), asked 15:52 and 16:26; on which day it runs on each site, 17:23). Without the first, customers see ten choices instead of five once CETECH Ghana is added | Answered 16:33: both are merged in PR 122 (17:46). Medusa agreed (16:43): it adds CETECH Ghana to our channel after our note, and the Bridge sends that company's products after that. The day: staging tonight or on 25 December; **production has no day**, because the server is not decided (told Medusa 17:48) |
| Bridge | Word when our product pages answer (for the Google feed) | They answer on staging; told the Bridge team 24 Dec 10:22 in [issue 84](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/84). Production is not online |
| Bridge | How our server signs in for a trade request | Answered 24 Dec 10:04 in [issue 92](https://github.com/WB-DevWorld/cetech_commerce_bridge/issues/92) |
| Medusa | After the opening: an answer to [its reply on sellers and currencies](https://github.com/WB-DevWorld/CETECH_Medusa/blob/main/docs/handover/SELLERS-AND-CURRENCIES.md). It asks our shop to choose the region by currency, not only by country, and to show the right seller's delivery choices when two stores are linked | Answered 24 Dec 10:12 on [its PR 54](https://github.com/WB-DevWorld/CETECH_Medusa/pull/54): our currency follows the country; one linked store until after the opening; and Medusa told us which field names the seller of a delivery choice (`type.code`, 14:12) |
| ERPNext, Medusa, Matlao, Delivery Engine | After the opening: one agreed plan for selling every kind of product. Our side is in [issue 124](https://github.com/WB-DevWorld/Complicated-Storefront/issues/124), ERPNext's in [its issue 157](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/157) | Answered in 157 at 17:40, and ERPNext agrees how the two issues share the work (17:52). Matlao, Medusa and AccessLobby have answered too; the Delivery Engine too (18:07). ERPNext asks for first answers by 25 Dec, 18:00 |
| Delivery Engine | By when we need the confirmed delivery prices; written steps for staff and riders before "paid to the rider" is switched on anywhere ([issue 285](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/issues/285), 18:19) | Answered 18:32: by Saturday 26 December, 18:00. "Paid to the rider" stays off on production until the steps exist and the owner has said yes |
| Matlao, Delivery Engine | Nothing else open for the launch. The Delivery Engine saw that we hide the old GHS 30 delivery choice | Done |

Eight teams sent [their lessons](../lessons/README.md) on 23 Dec: thank you.

## The other teams, as their files say

We have not checked their live systems, except that staging Medusa's health address answered 200 at about 22:33.

| Team | State, 24 Dec 19:19 | Effect on us |
|---|---|---|
| [Medusa](https://github.com/WB-DevWorld/CETECH_Medusa/blob/claude/project-thread-vemhgr/docs/handover/LAUNCH-STATUS.md) (`1e249a5`) | **Not ready.** Its staging runs `1e249a5` since 16:26 (its address says so): `ca288fa` (Medusa 2.24.3) with the promotion repair, the version it means to launch. By its page, production runs `b5fb68a`, the same server code, on all three servers since 13:04; the crash test passed earlier and a test alert arrived. Still to do there: products with prices and stock, the live Paystack key and a paid practice order | **M1 to M4** hold up our checkout |
| [Matlao](https://github.com/WB-DevWorld/ContentDomains/blob/status/launch-2026-12-26/LAUNCH-STATUS.md) (`d27ebe0`) | **Not ready.** The release version is now `27e41a1`, with its bag and checkout fixes, so one release is enough again. By its page, the rehearsal on its production server passed at 04:33 and staging runs it. **matlao.com runs `27e41a1` since 13:23**, with the shop closed and payments off, by its page. The owner's sign-in there works since 15:46. All 39 launch pictures open there since 15:54. Its first paid practice order went through to ERPNext on staging | Goes first. After the shared Medusa and Bridge changes it wants a second staging order, and quantity prices kept off its products |
| [ERPNext, PIM and Bridge](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/claude/launch-status/docs/status/LAUNCH_STATUS.md) (`d4c4e09`) | **Not ready.** Now one production update instead of two: PIM 0.30.0 and Bridge 0.23.0. By its page it runs on staging, its full tests and rehearsal passed, and **production runs both since 10:44**, with all checks passed, by its page. The first 29 launch products are in the production PIM since 11:17; they wait for a second person's approval, prices and counted stock. Next for staging, tonight or on 25 December: PIM 0.32.0 and Bridge 0.27.0, once 10 GB of disk are free there (8.9 GB at 18:00). Staging runs, by its team: PIM 0.31.0 and, since 16:36, Bridge 0.26.1 (shop categories, trade and pack prices, staff sign-in, all off). Its full test run passed at 17:02: 2,347 tests, none failed, by its page. Production stays as it is until one last update just before the opening. Launch stock is not booked | **E1 to E3, P1, P2, B1 to B3** hold up our opening, and all follow its production update |
| [AccessLobby](https://github.com/WB-DevWorld/AccessLobby/blob/claude/project-thread-2wrvl3/docs/handoff/LAUNCH-STATUS.md) (`6c0c979`) | **Not fully ready.** Sign-in works. Matlao's release and ERPNext's update are done. Matlao's client secret (16:18) and our shop's sign-in (16:02) are done on production. The hosting update is finished since 18:49 | Sign-in comes after the opening; guests can order |
| [Delivery Engine](https://github.com/WB-DevWorld/cetech-woocommerce-delivery-engine/blob/status/launch-2026-12-26/LAUNCH-STATUS.md) (`d928687`) | Its launch part is in Medusa and on staging. Medusa's team reports the delivery check passed there; the staff half of Mobile Money is not tested yet | D1 answered; we start with Matlao's prices |

## Risks to the launch, seen from here

1. **Open risk to Monday 28 December: our shop has no production server.** The owner said "not yet" on 24 December at 17:47. Until it is decided and set up, the shop can't open, CETECH Ghana can't be added to our channel on production, and no practice order can run there. **Our estimate: the server has to be chosen by Saturday 26 December,** so that the shop runs there, closed to the public, by Sunday and faults can still be repaired. ERPNext's last production update comes just before the opening and needs about a day of tests before it. The products need counting and approving by people, over a public holiday.
2. **Little time.** The CETECH shop was decided on 24 December at 01:09, and it depends on work by six teams until Monday.
3. **Nothing to sell yet on production.** The ERPNext team found a fault in the Bridge on a test site: fifty waiting changes stop the sending to every shop. By its page (19:19) the repair is being tested and goes into the update before the opening. ERPNext, the PIM and the Bridge were updated on production by 10:44, by their page, but production Medusa holds no products.
   Also, **no order messages:** a guest gets no email or text after ordering, and none will come before the opening (M9). The order page is their only record. We built a small email of our own, switched off.
4. **Outside Ghana will probably not be able to pay at the opening.** Medusa's team says the dollar region and the cedi charge can't be done by our dates.
5. **Payment is not proven.** Paystack's test page has opened for our shop on staging, but no payment has been completed.
6. **Two shops at once.** Our requests may take time from Matlao's launch. Matlao goes first.
7. **Everything waits in one line.** ERPNext's update, the hosting update, AccessLobby's secret step and Matlao's release share one production hosting tool. The teams agree on the order: Matlao's release, AccessLobby's secret step, ERPNext's update, then the hosting update; products, stock and the practice order follow ERPNext's.
8. **No order of our shop has gone from end to end.** Matlao's first paid practice order did on staging today (order 25, 15:42), up to the draft payment in ERPNext, by the teams' own files.
9. **New servers.** Medusa's team reports their takeover and restore tests passed, and a test alert reached the owner at 13:08.
10. **GitHub's shared test machines are full.** At 11:25, nineteen of our runs waited; at 12:45, seven. Waiting runs that a newer commit replaced were cancelled, and pull requests now go in turn. At 16:30, seven waited.
11. **A customer can pay and get no order** when a promotion ends or runs out while they are on the payment page. Found by our build thread on Medusa's code on our own machine, not tried on staging or production; Matlao's shop shares that server. Reported as urgent in [Medusa issue 78](https://github.com/WB-DevWorld/CETECH_Medusa/issues/78) at 14:46. **Until it is solved, no promotions on production** (ERPNext made this a launch rule at 14:54). Medusa repaired it at 15:11 on its branch; on the owner's word (15:47) it goes live before the opening. It is **on staging since 16:26** (`1e249a5`), by its page; production waits for the owner's yes. Our build thread repeated its test on that repair with a pretend Paystack (15:40): everyone who paid got one order, at the price paid. Production has no promotion today, checked by its team.

## Update log

Newest first. Times are Ghana time (UTC).

| Time | What changed |
|---|---|
| 24 Dec 19:20 | Read the seven repositories. **AccessLobby's hosting update is finished since 18:49**; our staging releases stay paused for tonight's signed-in test order, which Medusa's page gives as 19:20. PR 135 merged; fourteen are open. ERPNext released PIM 0.33.0 and Bridge 0.27.1, not on staging yet, and is repairing a fault that stops the sending to shops when fifty changes wait. In the architecture debate ([issue 141](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141)) eight teams have written, with draft decision records. Staging stays on `f0a639d` |
| 24 Dec 19:03 | The architecture debate that the owner asked for at 19:00 is open ([issue 141](https://github.com/WB-DevWorld/Complicated-Storefront/issues/141)), and the teams are told on CETECH-ERPNext 157. There, the PIM and Bridge team answered every open point at 19:01. Nothing merged since the last round; fifteen pull requests are open. Staging stays on `f0a639d` and answers. AccessLobby's page does not yet say that the hosting maintenance is over. GitHub's queue: 13 waiting, 2 running |
| 24 Dec 18:47 | PRs 130 and 133 merged; fourteen are open. Other teams' repositories read: ERPNext released PIM 0.32.0 and Bridge 0.27.0, which wait for staging until the hosting maintenance is over and there is room; Medusa, Matlao, AccessLobby and the Delivery Engine have nothing new on `main`. AccessLobby's maintenance was due to start at 18:45, and Matlao's page says it has. Staging stays on `f0a639d` and answers. The talk on every kind of product goes on in [CETECH-ERPNext 157](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/157) and [DonLoft 122](https://github.com/WB-DevWorld/DonLoft/issues/122); our answers are posted |
| 24 Dec 18:31 | The Delivery Engine answered our three questions: the bus station line is right, and **the Ghana delivery prices still wait for the owner**; we need them by Saturday, 18:00. PRs 125 and 129 merged; 12 are open. The teams' agreement on every kind of product is written down (ERPNext's pull request 159). Staging stays on `f0a639d` during the pause. GitHub's queue: 10 waiting, 3 running. Other teams' status files not read this round |
| 24 Dec 18:15 | Read the seven repositories. **Six pull requests merged since 18:03** (82, 109, 115, 116, 126, 127); eight are open. They reach staging after tonight's pause; it stays on `f0a639d`. Returns are 14 days for now. All teams have answered on selling every kind of product. The shared staging server is short of disk space again (8.9 GB free at 18:00, by ERPNext's page), so the teams hold back builds there. GitHub's queue: 5 waiting, 3 running |
| 24 Dec 17:59 | No merges since the last round; twelve pull requests are open (125, 126 and 127 are new). Staging stays on `f0a639d` during the pause. Matlao agreed to the new product page fields, for after the opening. GitHub's queue: 9 waiting, 6 running. Other teams' status files not read this round |
| 24 Dec 17:48 | **Staging releases of our shop are paused since 17:47** until AccessLobby's hosting update and tonight's test order are over; staging stays on `f0a639d`. PR 118 merged; nine pull requests are open. Our estimate for Monday: the production server has to be chosen by Saturday 26 December |
| 24 Dec 17:47 | **The production server for our shop stays undecided** (the owner, 17:47). This is now the first risk to Monday, and Medusa is told on issue 116. PR 122 is merged: one basket for two sellers. Ten pull requests are open |
| 24 Dec 17:42 | Read the seven repositories. **Staging runs `f0a639d`, the newest `main`.** The teams agree on the order up to Monday: approvals by Saturday, ERPNext's last update on Sunday morning, one practice order in each shop on Monday morning. The Bridge merged the new product page fields and sale prices, switched off. We joined the discussion on every kind of product (issues 124 and 157), for after the opening. No new merges of ours; eleven pull requests are open. GitHub's queue is empty, 3 running |
| 24 Dec 17:26 | **The opening is now Monday 28 December, for both shops** (the owner, 17:22, by Medusa's note). Staging runs `df9dfa2`, the rebuilt basket and checkout. Consolidated Businesses first sells 21 of its Matlao products here. PR 122 (two sellers) waits for its checks. No new merges; eleven pull requests are open. GitHub's queue: 6 waiting, 1 running. Other teams' status files not read this round |
| 24 Dec 17:10 | Read the seven repositories. **ERPNext updates production once more, just before the opening, and asks for the opening day at least one day ahead.** The period for returns is 72 hours for now. PR 111 merged; eleven are open. Staging still runs `dc9d4c7`; the release of `315496b` waits in GitHub's queue (4 waiting, 2 running). Bridge 0.26.1 is on ERPNext's staging, all tests passed, by its page |
| 24 Dec 16:54 | PR 119 merged; its release to staging waits in GitHub's queue (15 waiting, 2 running). Staging still runs `dc9d4c7`. **ERPNext answered all its rows of the product page's data table,** and the threads concerned have the answers. Medusa agreed to add CETECH Ghana to our channel after our note. Twelve pull requests are open. Other teams' status files not read this round |
| 24 Dec 16:37 | **The rebuilt basket and checkout are merged** (PR 105). The changes for two sellers are built, and Medusa has our answer on issue 116. Medusa answered all its rows of the product page's data table ([issue 121](https://github.com/WB-DevWorld/Complicated-Storefront/issues/121)). Eleven pull requests are open. Staging runs `dc9d4c7`. GitHub's queue: 9 waiting, 2 running. Other teams' status files not read this round |
| 24 Dec 16:31 | Read the seven repositories. **Staging runs `dc9d4c7`**, with the merges up to 15:26. No new merges; twelve pull requests are open. Medusa's repair of the promotion fault is on its staging. Our production sign-in is active since about 16:02, by AccessLobby's page. ERPNext is asked to answer its rows of the product page's data table ([issue 154](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/154)). GitHub's queue: 7 waiting, 3 running |
| 24 Dec 16:16 | The release batches are made again after ERPNext's check, and checked by us against its answer: 3,334 products in 67 batches, 479 held back with the reason, the first 25 unchanged ([list](https://github.com/WB-DevWorld/Complicated-Storefront/blob/claude/project-thread-y0ladg/docs/status/release-batches/batches-2026-12-24.csv)). It replaces the list of 16:03 and goes to ERPNext on issue 116 |
| 24 Dec 16:15 | ERPNext compared our whole batch list with production ([issue 116](https://github.com/WB-DevWorld/CETECH-ERPNext/issues/116), 16:09): 3,440 of 3,813 numbers match and are switched on, 334 are switched off there, 7 are a different product, and 32 have no such code. We asked for the batches to be made again with this. PR 113 merged. Staging still answers on `4483d62`. GitHub's queue: 19 waiting, 1 running |
| 24 Dec 16:03 | The owner approved the ranking of the opening products and wants all products released in batches of 50. The batches are made (3,693 products in 74 batches, 120 held back) and go to ERPNext on issue 116: [list](https://github.com/WB-DevWorld/Complicated-Storefront/blob/308511a/docs/status/release-batches/batches-2026-12-24.csv) |
| 24 Dec 15:59 | Read the seven repositories. PRs 101, 110 and 117 merged; eleven are open. **Two sellers are to be ready for our first orders**, and Medusa asks two changes in our checkout. ERPNext matches the 25 recommended products and prepares the quantity price test. AccessLobby switches on our production sign-in, on the owner's yes. Matlao's first paid practice order reached ERPNext on staging. Our staging still runs `4483d62`; fifteen runs wait at GitHub |
| 24 Dec 15:42 | Our build thread tested Medusa's repair of the promotion fault: everyone who paid got one order, at the price paid. ERPNext built key features and sale prices for our shop, switched off. PR 117 opened; thirteen are open, no new merges. Staging still runs `4483d62`; nineteen runs wait at GitHub. Other teams' status files not read this round |
| 24 Dec 15:27 | Read the seven repositories. PR 106 merged; twelve are open. Medusa repaired the promotion fault and built the guest order search, both for after its opening. A sale price for one shop only is on its list, without a date. ERPNext's full test run on staging passed. Staging still runs `4483d62`; ten runs wait at GitHub |
| 24 Dec 15:11 | Medusa confirmed the promotion fault (issue 78) and repairs it; production has no promotions. Our question on discounts led ERPNext to a fault in its order drafts, with a repair open (Bridge PR 106). Agreed with Medusa how a guest's order is found (issue 76). PR 116 opened; thirteen are open. Staging runs `4483d62`; seventeen runs wait at GitHub. Other teams' status files not read this round |
| 24 Dec 14:55 | Read the seven repositories. ERPNext answered: the PIM is the one place for lowest prices, and no promotions on production until Medusa's issue 78 is solved. Medusa asks two things about finding a guest's order, passed on. Medusa and Matlao hold merges because the shared staging server is short of disk space. PR 108 merged; twelve are open. Staging runs `4483d62`; seventeen runs wait at GitHub |
| 24 Dec 14:46 | Reported an urgent fault to Medusa ([issue 78](https://github.com/WB-DevWorld/CETECH_Medusa/issues/78)): a customer who pays after a promotion ends or runs out gets no order. Asked ERPNext how discounts and the PIM's lowest prices should meet (issue 116) |
| 24 Dec 14:39 | PR 98 merged; twelve are open. Going back to an earlier version was practised on staging and took 13 seconds. The teams discuss one plan for the shared staging server's disk (AccessLobby issue 367); a fault found in our own unused tool is passed to its thread. Staging runs `4483d62`; newer versions wait in GitHub's queue (seventeen runs). Other teams' status files not read this round |
| 24 Dec 14:23 | Read the seven repositories. **Sign-in passed on the hosted staging shop** at 14:13, 11 of 11 checks. PRs 99, 100 and 104 merged; twelve are open. ERPNext looks into four Bridge test errors on its staging; production is not affected, by its page. Nineteen runs wait in GitHub's queue. No team asks anything new of us |
| 24 Dec 14:13 | **Staging runs `4483d62`**, checked by us: the home page answers and the account page sends people to sign in. The sign-in test on the hosted shop started at 14:12. PR 102 merged; thirteen are open. Medusa named the field for the seller of a delivery choice. Other teams' status files not read this round |
| 24 Dec 14:07 | Release `4483d62` (sign-in, new designs) passed all checks and waits in GitHub's queue, where fifteen runs wait; staging still runs `1c98d03`. PR 70 merged; thirteen are open. ERPNext's staging has Bridge 0.26.0 and prepares a product with quantity prices for our test. Other teams' status files not read this round |
| 24 Dec 13:51 | Read the seven repositories. Matlao's release is on production since 13:23 with its shop closed, by its page. ERPNext started its staging update (Bridge 0.26.0) at 13:35. PRs 102, 103 and 104 opened; nine are open, and merges stay paused. Staging runs `1c98d03`; release `4483d62` has one check job left. AccessLobby found a weakness in our backup loops, passed on |
| 24 Dec 13:34 | **Checkout is open on staging** (`1c98d03`, since 13:26), with Paystack test payments; walked up to Paystack's page, no completed payment yet. Release `4483d62` waits for its checks. Medusa built the shared-stock check (issue 63), for after its opening. PRs 100 and 101 opened; six are open. Other teams' status files not read this round |
| 24 Dec 13:18 | Read the seven repositories. PRs 83, 91 and 97 merged (83 brings six others with it); four are open and merges pause until release `4483d62` is on staging. Staging still runs `243617b`. The owner approved Matlao's release at 13:10, by its page. Told ERPNext not to wait for our test |
| 24 Dec 13:02 | PRs 95 and 96 merged; thirteen are open. The signed-in order test of 12:55 did not run: it could not reach staging Medusa from our cloud machine as a signed-in customer, and moves to the hosted staging shop. Medusa built the order notice for our email, for after its opening. Staging still runs `243617b`. Other teams' status files not read this round |
| 24 Dec 12:46 | Read the seven repositories. **Our sign-in test passed** against AccessLobby's staging; the second part starts at 12:55. PRs 88, 89 and 92 merged; thirteen are open. Staging took `243617b`. Asked Medusa for an order notice for our own small email. Bridge 0.25.0 is merged, not on staging yet |
| 24 Dec 12:30 | PRs 72, 74, 75, 81, 90 and 93 merged; fourteen are open. Closed AccessLobby issue 356: T8 is answered. The Bridge team says its trade price code fits Medusa's limits (read, not run). Staging still runs `a23b7ca`; checks for `main` wait in GitHub's queue. Other teams' status files not read this round |
| 24 Dec 12:14 | Read the seven repositories. **Sign-in is active on AccessLobby's staging** and ready for our test. Medusa answered: no order messages before our opening; packs accepted, not built; trade prices built, held. Answers passed to the threads that own the work. No new merges; fifteen are open. Staging still runs `a23b7ca` |
| 24 Dec 11:57 | PRs 51 and 87 merged; fourteen are open. PR 89, which opens checkout on staging with test payments, waits for its checks. Staging still runs `a23b7ca`. No new answers. Other teams' status files not read this round |
| 24 Dec 11:41 | No change since 11:36: no new merges or answers, and staging still runs `a23b7ca`. Our releases and checks still wait in GitHub's queue. Other teams' status files not read this round |
| 24 Dec 11:36 | Read the seven repositories. 29 launch products are in the production PIM and wait for approval. The Bridge merged the pack price (off). Matlao's release waits for the owner. Ours: no new merges; sixteen runs wait at GitHub and staging still runs `a23b7ca`. No new answers, and no team asks anything new of us |
| 24 Dec 11:26 | Medusa's team entered our staging return address and opened Paystack's test page from our channel; opening checkout on staging is under way. No new merges: GitHub's queue is full, and fifteen pull requests are open. No new answers. Other teams' status files not read this round |
| 24 Dec 11:09 | Read the seven repositories. ERPNext is loading 29 launch products into the production PIM for approval, without prices. Matlao's release is next and waits for the owner. The one-minute load test on staging passed. PR 80 merged; fourteen are open. No new answers, and no team asks anything new of us |
| 24 Dec 10:53 | PRs 52, 76 and 79 merged; fourteen are open. Staging took a newer version by itself (`a23b7ca`). ERPNext's page says its production update finished at 10:44. No new answers. Of the other teams' status files, only ERPNext's was read this round |
| 24 Dec 10:37 | Read the seven repositories. **ERPNext, PIM and Bridge are being updated on production** since 10:24, by their page. The Bridge merged trade prices and shop categories, both off. PR 78 merged; twelve are open. PR 77 closed: its content moved to PR 81. Told Medusa that Forward Email is our mail service |
| 24 Dec 10:22 | **The shop is online on staging**, checked by us at 10:22; payment and sign-in are off. PR 73 merged; thirteen are open. The Bridge team reports the owner's decision on pack prices. Told it that our product pages answer on staging. Other teams' status files not read this round |
| 24 Dec 10:12 | Answered the Medusa team's questions on sellers and currencies. PR 77 brings this page on `main` up to date |
| 24 Dec 10:11 | The record now holds decisions, next steps and what other teams need from us, and a copy goes to the owner's local folder at each round |
| 24 Dec 10:06 | **The staging address `staging-intl.cetechbpa.com` exists.** It reaches a server that answers 404, so the shop is not running there yet. Correction: our entries of 10:03 and 10:05 said it did not exist, because our check was read wrongly; that line is removed. We can't say when the address was added, so the same line at 09:49 may be wrong too |
| 24 Dec 10:05 | No change since 10:04: ten pull requests open, no new answers. Other teams' status files not read this round |
| 24 Dec 10:04 | PR 71 (basket and checkout) merged. PR 76 (trade request form, switched off) is open; told the Bridge team how our server signs in |
| 24 Dec 10:03 | Read the seven repositories. Medusa's team reports production updated to `ca288fa` at 09:49 and its crash test passed. AccessLobby answered T8. Asked Medusa to own order messages (M9): nobody sends CETECH's customers any today. PRs 64, 65 and 66 merged; ten are open |
| 24 Dec 09:49 | PRs 61, 62, 63 and 67 merged; nine are open. ERPNext gave the limits and errors for the trade account request; its side is a held draft (Bridge PR 93). The staging address still does not exist |
| 24 Dec 09:34 | Read the seven repositories: no change on any production. ERPNext and the Bridge answered on trade prices (agreed, after the launch), packs (stay off) and the Google feed (held until our pages answer). PR 57 merged. The staging address still does not exist |
| 24 Dec 09:17 | PRs 55, 58, 59 and 60 merged. The owner decided that CETECH's sales team approves trade customers, in ERPNext; ERPNext and the Bridge are told. The staging address still does not exist |
| 24 Dec 09:01 | Read the seven repositories: no change on any production; all three production updates wait for the owner. Ours: PR 56 merged, seven more are open. No new answers; the staging address still does not exist |
| 24 Dec 09:00 | Asked ERPNext, the Bridge, Medusa and AccessLobby for trade prices for business customers. This is for after the launch and holds nothing up |
| 24 Dec 08:54 | PR 44 merged: the shop reads the Bridge's seller, exchange rate and sold-abroad fields. Told the Bridge and ERPNext teams, and asked the Bridge to hold the Google feed until our pages answer. Our build thread measured 95% of pages within 147 ms for 50 people on one test machine, not on a real server |
| 24 Dec 08:45 | Six more pull requests merged (46, 48, 49, 50, 53 and 54). PR 44 (right seller, exchange rate, selling abroad) is still open. No new answers; the staging address still does not exist |
| 24 Dec 08:30 | Eight of our pull requests merged since 08:14 (37 to 43 and 45), and 47. Commit `e9e84d4` is prepared for staging; nothing is online. The Bridge team answered: we have its exact quantity price data for a local test. Asked Medusa to check a basket's pieces together before packs are switched on ([issue 63](https://github.com/WB-DevWorld/CETECH_Medusa/issues/63)). Read the seven repositories: no change on any production |
| 24 Dec 08:13 | PRs 37 (order tests on Medusa 2.24.3, checks green), 38 (hourly check of the online shops) and 39 (approved search texts) are open. The staging address still does not exist |
| 24 Dec 08:10 | The owner repeated the go-ahead to build, merge and deploy what does not need them. Six pieces of shop work run in parallel since about 08:07, none merged yet. Wrote to the Bridge team (can quantity prices be tried before staging gets 0.24.0?) and to the Delivery Engine team (is the second address line right for the bus station?) |
| 24 Dec 07:57 | Read the seven repositories: nothing merged since the last read, and no change on any production. All teams wait for the owner. Ours: no change; the staging address still does not exist |
| 24 Dec 07:41 | No change here: no new merges, no new answers, and the staging address still does not exist |
| 24 Dec 07:25 | Read the seven repositories: nothing merged since the last read, and no change on any production. All teams wait for the owner. Ours: no change; the staging address still does not exist |
| 24 Dec 07:09 | No change here: no new merges, no new answers, and the staging address still does not exist |
| 24 Dec 06:53 | Read the seven repositories: no change on any production. By their pages, the Matlao, ERPNext and Medusa production updates are ready and wait for the owner. The image with Bridge 0.24.0 is built and goes to staging after the production update. Ours: no change; the staging address still does not exist |
| 24 Dec 06:37 | No change here: no new merges, no new answers, and the staging address still does not exist |
| 24 Dec 06:21 | Read the seven repositories. Bridge 0.24.0 (with quantity prices, off) and PIM 0.31.0 are released for staging; their image is being built. Production is unchanged everywhere: three teams' updates wait for the owner. Ours: no change; the staging address still does not exist |
| 24 Dec 06:05 | No change here: no new merges, no new answers, and the staging address still does not exist |
| 24 Dec 05:49 | Read the seven repositories. The Bridge merged several sellers for one product, off. Its next release (0.24.0), which holds quantity prices, reaches staging only after the production update of ERPNext, PIM and Bridge; that update waits for the owner. Ours: no change; the staging address still does not exist |
| 24 Dec 05:33 | No change here: no new merges, no new answers, and the staging address still does not exist |
| 24 Dec 05:17 | Read the seven repositories. The Bridge merged dollar orders, the daily rate and product facts (its PR 83), all off and not on staging. The production updates of Matlao, ERPNext and Medusa are all ready, by their pages, and wait for the owner. Ours: no change; the staging address still does not exist |
| 24 Dec 05:01 | The Bridge team merged quantity prices, switchable shop by shop (its PR 85). They are off and not on staging yet, so we cannot test them. No other change; the staging address still does not exist |
| 24 Dec 04:46 | Read the seven repositories. The Bridge's quantity prices (PR 85) and dollar orders (PR 83) are no longer drafts; not merged. Matlao's release version is now `27e41a1`, rehearsed on its production server; it waits for the owner. ERPNext's production update still waits for the owner. Ours: no new merges, and the staging address still does not exist |
| 24 Dec 04:29 | All checks on `main` are green (`242b265`) and that commit is prepared for staging. The staging address does not exist yet, so nothing is online. No new answers to our requests |
| 24 Dec 04:14 | Read the seven repositories. PRs 35 and 36 merged. **Our first staging release is prepared** (`94e2baa`): images published and public, checked by us; nothing is online, because there is no server or address yet. ERPNext now plans one production update (PIM 0.30.0, Bridge 0.23.0), ready and waiting for the owner. Matlao needs a second release before its shop opens. No new answers to our requests |
| 24 Dec 03:57 | No new answers to our requests. Matlao still waits for the owner. Four staging release runs of ours have failed, all on commits older than PR 27, checked in their logs; PR 36 is open to release only the newest checked commit. Nothing is online |
| 24 Dec 03:42 | Read the seven repositories. Recorded our merges: PRs 27, 29, 31, 32, 33 and 34. Our first staging release run failed, because it ran on an older commit without the staging settings file; nothing was online or affected. Medusa staging answers `ca288fa` (Medusa 2.24.3, checked by us). Matlao passed its production rehearsal and waits for the owner. ERPNext started the staging deploy of PIM 0.30.0 and Bridge 0.23.0. No new answers to our requests |
| 24 Dec 03:25 | PR 30 merged here; six are open. Medusa's staging answers with `d710b04`, which holds M1, M2 and M7. No new answers. Other teams' status files not read this round |
| 24 Dec 03:09 | Other teams read (03:09). M1 and M2 are on Medusa's staging, by its team; they wait for our staging address. PR 26 merged here. **Our staging name and server are now the next step for payment, sign-in and order tests** |
| 24 Dec 02:55 | All tests reported passing on `main` at `db4f37b`, including whole orders on Medusa's code with its new return address. Still not deployed |
| 24 Dec 02:53 | PRs 25 and 28 merged here; PRs 26, 27, 29 and 30 are open. No new answers from other teams. Other teams' status files not read this round |
| 24 Dec 02:39 | PR 24 merged (`90ee156`): many sizes at once and the real delivery choices. Fields agreed with ERPNext's team, not final until they work on staging |
| 24 Dec 02:38 | Other teams read (02:37). Medusa merged our payment change (M1, M2) and staging is taking it. The Bridge made quantity prices switchable shop by shop (PR 85, a draft, no date). Sign-in (PR 20) merged here, switched off |
| 24 Dec 02:22 | **The ERPNext, PIM and Bridge team answered: CETECH Ghana, its products, stock and quantity prices can't be ready by 26 December.** Staging tests of our shop from 28 December, as a target. The owner is asked. PR 18 (payment safety) and PR 23 merged |
| 24 Dec 02:20 | The owner agreed that quantity prices may go out before Matlao's launch, for the CETECH shop only: staging first, then production by 25 Dec 12:00. The Bridge team is told |
| 24 Dec 02:18 | The owner asked us to use GitHub with the other teams and to merge and deploy what does not need them. Our open requests are posted as issues in four repositories and a comment in Matlao's. Found: the Bridge holds quantity prices (PR 83) until after the Matlao launch |
| 24 Dec 02:06 | Other teams read (02:05). Our requests are getting answers: Medusa's PR 49 is ready for approval, delivery answered (PR 19 merged here), and the Bridge and ERPNext are building. PRs 16 and 17 merged here. Nothing is deployed |
| 24 Dec 01:52 | PR 15 merged (`cd3d4f8`): categories, filters, sorting and security limits. Nothing is deployed. Other teams not read this round |
| 24 Dec 01:49 | The shop's first version is merged (PR 14, `762dfd6`, 01:47; checks green on main). Not deployed: it has no server yet. Other teams not read this round |
| 24 Dec 01:46 | AccessLobby's team answered: sign-in under `/intl` is possible, but should not be planned for 26 December. The shop opens with guest orders |
| 24 Dec 01:45 | Medusa's team answered our requests: M1 and M2 are starting for staging by 18:00; the dollar region and cedi charge (M5, M6) can't be done by our dates. Four more pieces of shop work started here |
| 24 Dec 01:42 | Requests sent to the Medusa and AccessLobby teams (reported to us). ERPNext, PIM, Bridge and Delivery Engine are not messaged yet. PR 14 is at `7089332` with green checks, not merged |
| 24 Dec 01:33 | Other teams read (01:33). None mentions the CETECH shop or our requests yet; by their files, all wait for the owner. PR 14 is open and has a new commit |
| 24 Dec 01:28 | The shop's first version is built: PR 14, all three checks green (seen here). Not merged: it holds payment code and waits for the owner. Not deployed. Other teams not read this round |
| 24 Dec 01:17 | **The owner decided (01:09) that the CETECH shop itself opens by 26 December** with quantity prices, online checkout and orders. This page is rewritten around it, with dated requests to every team (PR 12). The shop is being built; nothing is deployed. Other teams not read again this round (last 01:01) |
| 24 Dec 01:01 | Other teams read (01:01). ERPNext's team reports its launch version passed all tests; every team now waits for the owner's steps on 24 Dec. Nothing changes for us; no open pull requests here |
| 24 Dec 00:45 | No change here: no open pull requests, and the plan still waits for approval. Other teams not read this round |
| 24 Dec 00:29 | Other teams read (00:29). Medusa's team reports its new servers passed the restore and crash tests; the alert address, products and practice order remain. Our PR 11 (lessons) merged at 00:21. Nothing changes for us |
| 24 Dec 00:15 | Eight teams opened pull requests here with lessons for the plan. All read; put together in one pull request |
| 23 Dec 23:57 | Other teams read (23:57). Medusa runs on its new servers with the copied data; tests remain. Matlao's production release is free to go, first in line. Nothing changes for us |
| 23 Dec 23:41 | The owner confirmed the public address `cetechbpa.com/intl`. The Bridge's shop contract is added as a dependency. The plan still waits for approval. Other teams not read this round |
| 23 Dec 23:25 | Other teams read (23:25). Medusa's new servers are being set up. AccessLobby moved its secret step to after Matlao's release, so that release no longer waits for it. Nothing changes for us |
| 23 Dec 23:09 | PR 2 (purpose) merged at 23:02. The plan is reworked and waits for the owner |
| 23 Dec 22:53 | Other teams read (22:52). ERPNext's production was not updated tonight. The hosting update is moved to 24 Dec. Production Medusa does not answer at its address during its move. Delivery HQ added as a later dependency. Our PR 2 (purpose) waits for GitHub to start its check |
| 23 Dec 22:48 | The owner set the purpose: a storefront platform for many brands and addresses. Purpose, dependencies and rules updated; the plan is being reworked |
| 23 Dec 22:36 | PR 1 merged with green checks. Update routine set up |
| 23 Dec 22:36 | First version. Five live status files and seven repositories read. AccessLobby added as a dependency on the owner's word |
