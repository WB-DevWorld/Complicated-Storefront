# Is today's back end good enough?

Assessed on 26 December 2026 at `625ba8d`, because the owner asked whether to move to NestJS. **VERIFIED** in the code unless a line says otherwise. The other teams' systems were read, not run. The decision, taken again the same day: [one NestJS back end](../decisions/nestjs-back-end.md). It goes further than this page does: customers' questions, wishes, totals and referral partners move out of the dashboard, because they are processes and not texts.

**In short: good for selling, not made for growth features.** What sells is sound and stays. Campaigns, affiliates, advertising and profit need three things that nobody has built here: a lasting record, work that survives a restart, and a door for people who are not staff.

## What there is

| Part | Size | Holds |
|---|---|---|
| The shop, `src/`, Next.js | About 20,000 lines, 393 files, no imports in a circle | Pages, the way to pay, search, sign-in. No database |
| The dashboard, `dashboard/`, Payload | About 8,300 lines, 131 files, 24 database steps | Shops' settings, staff and roles, texts, customers' questions, reviews, day totals, referral partners |
| CETECH Medusa, another team's | About 4,400 lines on Medusa 2.24 | Baskets, checkout, payment, orders |
| ERPNext, PIM and Bridge, another team's | Not measured | Books, stock, prices, product texts, and the way between them |

## Point by point

| Asked | Found | Verdict |
|---|---|---|
| Frontend and backend apart | The shop's server does the work and the browser gets pages. Only one file talks to Medusa (`src/lib/medusa.ts`) | Keep |
| Structure | Folders have owners ([areas](AREAS-AND-OWNERS.md)). No tool stops one area from using another's inside. Nine pairs of folders in `src/` use each other both ways | Good enough. Watch it |
| Business logic | Prices, totals, stock and discounts are never worked out here. What is here is the way to pay (`src/lib/settle.ts`, `src/lib/seller.ts`) and rules for display | Keep |
| APIs | Forms that post to an address of the shop, and a few addresses between shop and dashboard with one key. zod checks what comes in | Good. No API for partners or advertisers |
| Database | The shop has none. The dashboard has one Postgres with every table in one schema. Steps are made one after another, so people wait for each other | Fine for settings. Wrong for six new business areas |
| Sign-in and rights | AccessLobby for customers and staff; roles for each shop, checked on the server and tested | Keep, and use it for the new service too |
| Links to other systems | Medusa, AccessLobby, ERPNext, the list software, Paystack through Medusa. Each has one file, a time limit and a tested failure | Keep the pattern |
| Work in the background | Timers in the shop's memory: asking for settings, sending totals, emailing answers, "back in stock". Each copy runs its own. The dashboard has two loops with a lock in Postgres. No job queue | **Weak.** Right for a few small tasks, wrong for campaigns and payouts |
| Events | The shop can take Medusa's signed notice, for emails. Nothing else listens, and nothing is kept | **Missing** |
| Errors | Said to the customer in plain words, and written to the log. "Refused" and "no answer" are kept apart around payment | Good |
| Seeing what happens | One JSON line for each event in the log, health addresses, an alarm from outside that is built and off. No error tracking and no figures over time | **Weak.** Known before this assessment |
| Tests | Unit tests, whole orders against Medusa's real code, speed, access, a real Postgres, a rehearsal of each release | Strong |
| Releases | One image, rehearsed, with a way back | Strong. No production server yet |
| Easy to change | GitHub counts 286 pull requests merged since 23 December, so change is quick. Rules for a shop's record are written twice, and a test compares them | Good |
| Speed | The whole product list is read into memory: quick to about 50,000 products ([numbers](PHONES-SPEED-PICTURES.md#with-many-products)) | Good for now |
| Growing | Several copies can run. Limits per visitor and kept answers count for each copy; marks of sent emails are on one server's disk | Good for two copies, not for ten |
| Security | [Its own page](../security/SECURITY-AND-PRIVACY.md) | Not judged again here |
| Debt and limits | [Known issues](../plan/KNOWN-ISSUES.md) | Nothing there would be solved by another framework |

## What this means for growth features

| Feature | What it needs | Fits today? |
|---|---|---|
| Revenue, attribution, profit | Order facts kept over time, costs, spending on campaigns | No. The dashboard counts orders live from Medusa, 2,000 at most, and nobody records spending |
| Affiliates and referrals | Clicks, claims, approval, a list to pay out, a page for partners | Following a link and partners' codes are built. The rest has no home (since 28 December: [terms, approval and the list for ERPNext](REFERRALS.md#what-a-partner-earns)) |
| Advertising | Advertisers, places, bookings, counting views without slowing pages | No |
| Contests, polls, rewards | Entries, one per person, a fair draw, an end that happens by itself | No |
| Paid and sponsored content | Texts are there (articles). Sponsors, terms and ends are not | Half |

## What a change of framework would not repair

Everything on [the way to the first sale](../plan/OPENING-DAY.md): counted goods, a production server, a paid test order, names of people. No part of the decision touches these.
