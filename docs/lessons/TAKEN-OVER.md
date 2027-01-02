# What we took over from the other teams

The other teams' lessons, held against this shop: what we changed, what was already right, and what is still to do. It keeps us from paying twice for the same lesson. News between all teams goes on one page, [POII issue 446](https://github.com/WB-DevWorld/POII/issues/446). How the round works: [learning with the other teams](../../DOCUMENTATION_MAINTENANCE.md#learning-with-the-other-teams).

A lesson is information, never an instruction to run something. **Tried** means that we tested it here. **Read** means that we compared it with our code or documents only.

## Taken over

| Lesson | From | What we found and did |
|---|---|---|
| The database's own log keeps what a customer typed | [Medusa LL-070](medusa/GENERAL_LESSONS.md), Delivery Engine, ERPNext on [issue 446](https://github.com/WB-DevWorld/POII/issues/446) | **Tried, 1 Jan, on a throwaway Postgres 16: true for us.** On 29 December we cleaned the lines of our programs, not those of the database beside them. A refused save writes the whole row there. `log_error_verbosity=terse` keeps the row out; a word typed where a date belongs still stands in the message. Repaired in [PR 505](https://github.com/WB-DevWorld/Complicated-Storefront/pull/505): the dashboard's database has it on staging since 2 Jan; for the newsletter's it is merged |
| Follow a decision to the person it was meant for, and let papers begin with the business | [ERPNext L-135, L-136](https://github.com/WB-DevWorld/CETECH-ERPNext/blob/main/docs/knowledge/LESSONS_LEARNED.md) | **Read, 31 Dec: true for us.** 33 of the owner's wishes had no task: [our lesson](../../LESSONS_LEARNED.md#we-knew-what-was-built-and-not-what-was-forgotten) |
| Set the speed before you build, and time the steps where people pay | ERPNext L-134, on [issue 446](https://github.com/WB-DevWorld/POII/issues/446) | **Tried, 31 Dec: true for us.** The targets stand in the [pass marks](../plan/PASS-MARKS.md), and the speed test buys something: [our lesson](../../LESSONS_LEARNED.md#quick-for-one-buyer-slow-for-twenty-five) |
| A refusal says why and what next, and every waiting step has a way out | A team's test with people new to their shop, 31 Dec | **Tried, 31 Dec: true for us in the shop and the dashboard.** Repaired: [our lesson](../../LESSONS_LEARNED.md#everything-worked-for-whoever-already-knew-why) |
| Asking and confirming must be two presses | [Matlao L-61](https://github.com/WB-DevWorld/ContentDomains/blob/main/docs/retrospective/LESSONS_LEARNED.md) | **Tried, 30 Dec: true for us, in both.** Holding Enter answered the dashboard's questions with yes, and added a product 47 times in the shop. Repaired: [our lesson](../../LESSONS_LEARNED.md#a-held-key-that-said-yes) |
| The server that answers must be the last to hang up | AccessLobby on [issue 446](https://github.com/WB-DevWorld/POII/issues/446), Matlao L-62, Tool Tracker | **Tried, 30 Dec: true for the shop and the dashboard.** Matlao's warning about stopping was true as well. Both repaired: [our lesson](../../LESSONS_LEARNED.md#the-one-who-answers-hung-up-first) |
| A connection in use needs a listener of its own | [DonLoft](from-donloft.md#23-a-connection-inside-a-transaction-needs-its-own-listener), Matlao L-56, AccessLobby 120 | **Tried, 29 Dec: true for us.** One lost connection ended the whole back end, in three ways of losing it. Repaired: [our lesson](../../LESSONS_LEARNED.md#one-lost-connection-ended-the-whole-program). The dashboard survives it |
| An error message carries people's data, also outside a restore | Tool Tracker L-057, Matlao L-57, DonLoft 58 | **Tried, 29 Dec: true for us.** A failed save in the dashboard wrote names, addresses and phone numbers into its log. Repaired: [our lesson](../../LESSONS_LEARNED.md#a-save-that-failed-wrote-a-person-into-the-log) |
| Test with the version you ship | [Tool Tracker L-093](https://github.com/WB-DevWorld/Tool-Tracker/blob/main/docs/knowledge/LESSONS_LEARNED.md) | **Read, 29 Dec: true for us.** The images have Node 22. The checks named no version, and GitHub's newest computers bring Node 24. They now use 22, and `tests/unit/node-version.test.ts` holds both together |
| Look for the kind of box, not only the one that was wrong | Matlao L-55, DonLoft | **Tried, 29 Dec: true for us.** Two new pages read "1,250" as 1.25. Repaired: [our lesson](../../LESSONS_LEARNED.md#1250-that-became-125) |
| A restore leaves behind what came after the copy | [Medusa LL-076](https://github.com/WB-DevWorld/CETECH_Medusa/blob/claude/project-thread-pu0htf/docs/knowledge/LESSONS_LEARNED.md#ll-076) | **Tried, 25 Dec: true for us, and worse.** After our written restore of the dashboard's database, the next release could not have started. The steps are corrected: [the lesson](../../LESSONS_LEARNED.md#a-restore-that-worked-and-would-have-stopped-the-next-release) |
| A restore brings back what people had ended | [DonLoft 26](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/knowledge/LESSONS_LEARNED.md#26-a-restore-can-undo-a-decision), AccessLobby 66, [POII](from-poii.md#new-on-25-december) | **Tried, 25 Dec: true for us.** A member of staff who was switched off could work again. [Hosting](../runbooks/HOSTING.md#the-operator-dashboard) now says what to do again after a restore |
| A restore that fails can print a customer's row | AccessLobby, [issue 446](https://github.com/WB-DevWorld/POII/issues/446), 27 Dec, and Medusa | **Tried, 27 and 28 Dec: true for us.** With invented rows, both `pg_restore` and the database's own log showed people. Our [restore steps](../runbooks/HOSTING.md) say only STOP, swap the databases only after a good restore, and start with `log_min_messages=fatal`, AccessLobby's corrected advice. A first setting (`terse`) had left a value in the log. With the new one, a wrong value and nine cut-off files left nobody there |
| Choose first, and limit afterwards | ERPNext L-98 | **Read, 28 Dec: true in one place.** The dashboard's first page takes the 500 texts changed last, of all shops together, and then counts each shop's drafts. Somebody with many shops reads too low a number. Passed to the dashboard's keeper. The orders page goes on until it has enough |
| When a date moves, look at everything that waited for it | [DonLoft 56](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/knowledge/LESSONS_LEARNED.md) | **Read, 27 Dec: true for us.** Some thirty lines in our documents wait until "after the opening". That meant days, and since the opening moved to January 2028 it means a year. [Our lesson](../../LESSONS_LEARNED.md#after-the-opening-had-come-to-mean-a-year), and a note in the [roadmap](../plan/ROADMAP.md#4-after-the-opening) |
| A check that starts with `!` may never fail | AccessLobby 100, Medusa | **Read, 27 Dec: half true for us.** Two checks of the switch to the shop's address passed when the page could not be read at all. [PR 326](https://github.com/WB-DevWorld/Complicated-Storefront/pull/326) repaired them the same evening |
| A failed backup can become an outage | [DonLoft](from-donloft.md#18-rehearse-the-failure-of-each-step-of-a-release) | **Tried, 25 Dec: true for the dashboard.** When the copy before a release fails, the old dashboard has already been stopped. The shops go on selling. Written in [hosting](../runbooks/HOSTING.md#the-operator-dashboard) and [known issues](../plan/KNOWN-ISSUES.md) |
| Writing lessons is half the work; somebody has to read them | [POII issue 446](https://github.com/WB-DevWorld/POII/issues/446), Medusa LL-077 | A daily round, and this page |
| Green work needs somebody watching it | Delivery Engine 23, Tool Tracker L-030 | Two teams' lessons for us had waited nearly two hours, all checks green, because nobody here was told to look. Merged 25 Dec; the round now looks for them |

## Already right here

| Lesson | From | Where it stands here |
|---|---|---|
| Try the turn of the year before it comes | ERPNext L-148, on issue 446, 31 Dec | **Seen, 1 Jan.** All checks of `main` ran after midnight and passed, those with a database and a browser too |
| Before another system changes a sentence, ask who reads its words | Medusa LL-102 | **Read, 1 Jan.** `errorCode` in `src/lib/page.ts` goes by Medusa's code for "not enough stock" first. The new sentences fit its second look as well |
| List everything that can start an action, also what runs monthly | DonLoft 73 | **Read, 1 Jan.** Our timed workflows only test, and on GitHub's computers. None builds on or writes to a server |
| A grey button is a question without an answer | DonLoft 72 | **Read, 31 Dec.** In the shop only arrows and sizes that can't be had are grey. In the dashboard the buttons wait for work under way, or say what is missing beside them |
| A link to a part of a page can arrive before that part | Matlao and AccessLobby on issue 446, 31 Dec | **Read, 31 Dec, not tried with a slow answer.** Links between pages lead to parts that come with the page itself. The dashboard's links into a long form wait for the field (`jump.tsx`) |
| Show what is sold out, with a label | The same test, 31 Dec | **Read, 31 Dec.** It stays in the lists, last and labelled, and its page offers "Tell me when it is back" |
| One honest delivery price on every page | The same test | **Read, 31 Dec.** The product page, the basket and the checkout ask the same place and show the same choices |
| Nothing chosen for the customer without saying so | The same test | **Read, 31 Dec.** No way of delivery is chosen beforehand, and the chosen one stands out |
| An order's messages have its number and a direct link | The same test | **Read, 31 Dec.** The order email has both. It is switched off until the owner says yes |
| A message to staff opens at the thing it is about | The same test | **Read, 31 Dec.** Each email to staff links to the question, return or wish itself |
| Renewing a sign-in must accept a later `auth_time` | AccessLobby, issue 446, 30 Dec | **Read, 30 Dec.** The shop renews no sign-ins, and accepts a later time when it asks for a fresh one |
| A copy's program must trust the real storage's certificate | AccessLobby 127 | **Read, 30 Dec.** Ours runs on Node, which brings its own certificates. The real storage hasn't been tried yet |
| Lines of a basket come in no fixed order | Medusa, issue 446 | **Read, 30 Dec.** `asAdded` sorts by time and then by id |
| "Never replace a copy" must accept the same copy twice | [DonLoft](from-donloft.md#25-never-replace-must-accept-the-same-copy-twice) | **Read, 29 Dec.** Each copy goes to a folder named after its time (`recovery/copies/keep.mjs`), and nothing is sent when nothing changed |
| After a refund an order's total falls in Medusa | [Medusa](medusa/BUILDING_ON_THIS_MEDUSA.md#payment-and-order) | **Read, 29 Dec.** The shop, the reports and the staff's pages add `credit_line_total`, and the sellers' parts keep the amounts of the first day |
| A choice box is as wide as its longest option | Matlao L-58 | **Read, 29 Dec.** Our styles hold them to the width of their box. Safari's engine looks at the main pages in each check |
| A container keeps the old folder after a Dokploy deployment | AccessLobby 118 | **Read, 29 Dec.** Nothing in `deploy/` mounts a file from the repository |
| Restore in one transaction, or a damaged copy empties the database | Medusa LL-075, Delivery Engine 61 | **Tried** with a cut-off file: all 50,000 test rows stayed. Our command had `--single-transaction` |
| Remove old copies only after a new one worked | Medusa LL-072 | `deploy/dashboard.yml`, held by `tests/unit/backups.test.ts` |
| Keep one-time addresses out of the background worker | Matlao L-30 | **Read.** `src/pwa/worker.ts` leaves account and payment pages to the browser and has no navigation preload |
| Paid means captured and read back | Matlao L-13 | **Read.** The shop asks Medusa and never trusts the return from payment |
| Cleaning a picture must keep the mark "made with AI" | DonLoft, Matlao L-38 | **Read.** `src/media/resize.ts` and `dashboard/src/pictures.ts` write it back into each size |
| Limit Docker's logs from the first Compose file | AccessLobby | **Read.** Every file in `deploy/` has a limit |
| Forwarding a request passes on more than you see | Matlao L-39 | **Read.** `src/visitors/umami.ts` makes a request of its own, without the visitor's cookies |
| A comparison of two empty answers says "the same"; `pipefail` doesn't see a failure inside `<( … )` | ERPNext L-78, Delivery Engine | **Read.** Two workflows use the form (`alarm.yml`, `live-check.yml`). Both read a line from it, and stop when none comes |
| A missing list is not an empty list | ERPNext L-65 | **Read.** When Medusa sends no holidays, the shop still has the dates in its own record (`src/lib/days-off.ts`). A date in neither is not known |
| Don't let a block list refuse ordinary addresses | AccessLobby 71 | `dashboard/tests/ready.test.ts` has an address that must pass beside those that must not |
| Agreement belongs to one exact amount | Matlao XL-018 | When the total moves, the customer must confirm again: [the lesson](../../LESSONS_LEARNED.md#an-old-basket-keeps-its-old-price) |
| Read a typed amount the way people write it, or ask | Matlao L-44, ERPNext, Delivery Engine 93 | **Tried** with ten ways of writing. On 25 December. Since then more pages take money, and two were wrong: see above. What a campaign cost (`dashboard/src/profit.ts`) refuses "12,50", "12 50", "1,250" and "1.250,00" and says how to write it. It never guesses |
| The browser proves which device it is, not who ordered | AccessLobby 96 | **Read.** A guest's order goes into an account only with two of three proofs: this browser, the confirmed email, the order's phone number (`src/auth/keep-order.tsx`) |
| A partner can stay silent, which is not the same as failing | Matlao L-45 | **Read.** Each call from the shop to Medusa, the dashboard, the newsletter, the statistics and the Bridge gives up after a set time. How the pages feel while they wait is not tried |
| The payment package may repeat a refund | Medusa LL-083 | **Read.** The back end first asks Medusa whether the refund is there, by the refund's own id, and sends that id along (`backend/src/engine/kinds/refund.ts`). Switched off, and not tried with the real Paystack |
| Test a wall by breaking the thing in front of it | AccessLobby 104 | **Read.** `backend/tests/registry.test.ts` and `walls.test.ts` ask with SQL written by hand, without our own checks in front |
| Never `unless-stopped` for what must come back after a crash | AccessLobby 63, Medusa LL-066 | We met it on the same day: [our lesson](../../LESSONS_LEARNED.md#after-docker-crashed-the-containers-stayed-down) |

## To do

None of it holds up the opening.

| Lesson | From | What it means here |
|---|---|---|
| A new standard value does not reach a server that saved the old one | Matlao L-65 | The dashboard stores a whole shop at each save. Before a standard value changes, look at what the shops have saved, and read it on the server afterwards |
| A good refusal can get lost on the way to the page | Tool Tracker L-098 | The shop turns a refusal it doesn't know into one general sentence. Collect every refusal of the back end, and let a test fail when one has no words |
| **What is switched off can still cost time at every step** | Delivery Engine 104, on issue 446, 31 Dec | **Read, 31 Dec: partly true for us.** Medusa 2.24.3 reads every way of delivery for an address, also those switched off, and throws them away afterwards. Ours stay in Medusa when somebody switches them off. A seller can have 30 at most, so it can't grow without end. Before stores with many sellers open: time the delivery step with 1 way and with 30 switched off |
| **Watch people who have never seen the shop** | The same test, 31 Dec | Our tests can't do it. Two rounds before the opening in January 2028: one with tasks, and one without any help. Staff try the dashboard the same way |
| Give a waiting order a way to be cancelled at once | The same test | Only for [Mobile Money sent by hand](../architecture/MOBILE-MONEY-BY-HAND.md), off in every shop: today such an order ends by itself after its time. Needs an answer from Medusa's team before it is switched on |
| Let "Install" be found again after "Not now" | The same test | The offer stays away for 30 days, and no menu leads to it |
| **Put the time limits of one journey side by side** | AccessLobby 86, [DonLoft](from-donloft.md#20-put-the-time-limits-of-one-journey-side-by-side) | **Read, 26 Dec: true for us.** A started sign-in is forgotten after 10 minutes; the link in AccessLobby's email works for 30. Repaired in [PR 302](https://github.com/WB-DevWorld/Complicated-Storefront/pull/302), for the shop and the dashboard: merged 26 Dec, not on staging yet. Still to try: a real sign-up whose email is opened after 10 minutes |
| Look at which picture a phone really loads | Matlao L-49 | Open staging as a phone with two and three dots per pixel, and read the names of the files it fetched |
| **Count how often a scheduled check really ran** | Matlao L-47, ERPNext L-82 | **Counted, 27 Dec: true for us.** `live-check.yml` is planned every hour, and GitHub ran it 5 times in 24 hours, once with more than 7 hours between two runs. So the alarm at Cloudflare ([hosting](../runbooks/HOSTING.md)), not switched on yet, is needed before the opening. Our documents said "every hour"; corrected |
| A visitor who comes back is another test than a first visit | AccessLobby 92 | Sign-in and the basket once more after the background worker has taken over |
| Let people agree to exactly what they saw | Matlao XL-026 to XL-028 | When a store changes its plan: does "Confirm" refuse when the price moved since the page was opened, and does a double press pay once? |
| Leave one browser open while the other person works | ERPNext L-97 | Two staff on one seller's order: send, pay back and decide a dispute from an old page |
| Compare what stands on a server with the repository | Tool Tracker L-047 | Dokploy holds a copy of our Compose files. Does anything tell us when it is an old one? |
| Test approved changes together before several merge at once, and watch what is left of a shared limit | [POII L-67](https://github.com/WB-DevWorld/POII/issues/446) | `main` runs every check after each merge, so we would see it, but late. Join waiting changes that touch the same pages first |
| Never show an identifier as a name | [DonLoft](from-donloft.md#22-never-show-an-identifier-as-a-name) | Reviews and referral partners: look for "name, or else" |
| An alarm page must fail out loud | DonLoft 70 | `/health/alerts` always answers 200 and says `attention` in its text. Our own watcher reads the text. Before AccessLobby's monitoring is asked to watch it, find out whether it reads only the status |
| Test wherever an answer is fetched early | DonLoft 65 | The shop's early loading of the next page: change the basket, then go back |
| Say "not confirmed" when an answer was lost | CashNarra 1, POII L-43 | The basket and the order do it since 26 December. Look at the forms: questions, returns, prices |
| Try what a stand-in answers too kindly | Tool Tracker L-028 | With the real AccessLobby: sign in again right after signing out everywhere, and work past the time limit |
| Signing out here leaves the shared sign-in open | Tool Tracker L-055 | What do our words tell somebody on a shared computer? |
| Slow each request down once in a browser test | Tool Tracker L-029 | The checkout, with 300 ms more on every answer |
| Try every off switch once | Medusa LL-061 | Each switch in our runbooks, once, on staging |
| An extra step on an order needs a time limit | Medusa LL-068 | Order emails and the counting of orders: try each one failing **and** hanging |
| Test a cache with a planned price change | Medusa LL-071 | A sale that starts and ends at a set time, against our kept answers |
| One browser can hold two people | Matlao L-18 | Two accounts, two tabs, one open basket |
| Order with everything a real basket can hold | Delivery Engine 48 | One order with two products, a discount, tax and a changed delivery |
| A page that asks once at the start can stay dead | [DonLoft](from-donloft.md#14-a-page-that-asks-once-at-the-start-can-stay-dead) | Basket and payment page with Medusa away; sign-in with AccessLobby away |
| A stand-in picture can cost more than the error | [DonLoft](from-donloft.md#13-a-copy-for-errors-can-cost-the-customer-more-than-the-error) | A list page with one very large photo, measured on a phone |
| A quiet fallback hides that the fast way never worked | AccessLobby 72 | Look at each fallback once: would anybody notice that it is always used? |

## Rounds

Newest first. A round without anything for us adds no line.

| Date | Read | Result |
|---|---|---|
| 1 Jan 2027 | Issue 446 in full, what ERPNext, Matlao, DonLoft and Tool Tracker added to their files, and a pull request of Medusa to its pages here, merged | One gap found: the log of our own database. Three things already right, two to do |
| 31 Dec 2026 | Issue 446 in full, and what ERPNext, Medusa, Matlao and DonLoft added to their files | One gap found: wishes without a task. Speed targets taken over. Two things already right, one to do |
| 30 Dec 2026 | Issue 446 in full, and what AccessLobby, ERPNext, Medusa, Matlao and DonLoft added to their files | Two faults found and repaired. Three things already right, two to do |
| 29 Dec 2026 | Issue 446 in full, what AccessLobby, Matlao and Tool Tracker added to their files, and pull requests of DonLoft and Medusa to their pages here, both merged | Four faults found and repaired. Four things already right |
| 28 Dec 2026 | Issue 446 in full, and what Medusa, ERPNext, AccessLobby and Matlao added to their files, by title | Restore steps corrected again. One wrong count found in the dashboard. Two things already right, three to do |
| 27 Dec 2026 | Issue 446 in full, and what AccessLobby, ERPNext, DonLoft, Matlao and Tool Tracker added to their files, by title and in full where it fitted us | Restore steps corrected. Many plans found that lean on the old opening date. Three things already right, four to do |
| 26 Dec 2026 | Issue 446, and by title what AccessLobby, ERPNext, DonLoft, Matlao and Tool Tracker added to their files. CashNarra has joined the page | One fault of ours found (time to sign in). Two things already right |
| 25 Dec 2026 | What ten repositories added since 24 December. In full: the new lessons of Medusa, AccessLobby, DonLoft and POII. In part: Matlao, the Delivery Engine, ERPNext and Tool Tracker, by title and where a title fitted us | Restore steps corrected and rehearsed. All nine teams joined issue 446 the same evening |
