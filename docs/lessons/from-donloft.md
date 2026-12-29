# Lessons from DonLoft

**First written 23 December 2026, last added to on 25 December. Advice from another team, not decisions.** Your [rules](../../AGENTS.md) and the plan the owner approves come first. The owner asked DonLoft to share what it learned, and to add to it every three days.

[DonLoft](https://github.com/WB-DevWorld/DonLoft) is a file workspace and a file store for other apps. It also uses Next.js, AccessLobby sign-in and a shared staging server, so part of its road is ahead of you. Below is only what we think applies to a storefront for many brands. The full record is in [DonLoft's own documents](https://github.com/WB-DevWorld/DonLoft/tree/main/docs/knowledge).

How to read it: **what happened** at DonLoft is fact, with a link. **For the storefront** is our recommendation, made from your README, rules and status file of 23 December. We have not seen your draft plan.

## What happened, in short

- 14 to 16 December: seven versions of a browser-only prototype. No server.
- 17 December: one real file went from the browser to the server and back. Staging opened, and the main app moved to the real server.
- 21 December: an outside review found real faults behind green checks.
- 22 and 23 December: repairs, storage, backups, webhooks, app access, and a rehearsal of production.
- 24 and 25 December: load tests, a second browser engine, restores after losing the whole database, previews of files, and agreements with the other teams.
- Today: works on staging. Opening planned for 28 December. **Never deployed to production and never used by a real customer.** Take the lessons as those of a team that has built, not yet of one that has run a live service.

## Settle these in the plan

| Question | What happened at DonLoft | For the storefront |
| --- | --- | --- |
| What does each record belong to? | Only personal spaces were built. Teams and apps had to be added to every access rule later ([PR 82](https://github.com/WB-DevWorld/DonLoft/pull/82)) | Put the brand on every record, setting, stored answer, log line and test from the first commit, even with one brand. Choose the brand on the server from the visitor's address, never from something the browser sends |
| What is real? | Demo and product shared one app, and real users were told demo things ([PR 79](https://github.com/WB-DevWorld/DonLoft/pull/79)) | Keep sample shops in their own module. Label every simulated dashboard page and list what must be real before the first sale |
| What is the first journey? | Price tools came before uploads. When one real journey became the goal, it took about an hour of merges | One product, one brand, one test order: address, basket, sign-in, delivery price, test payment, order in Medusa, on staging. Dashboard and second brand after that |
| How many addresses share sign-in? | Exact return addresses, a DNS record, a reviewer and an activation were needed. Staging switched to real sign-in four days after the code was ready ([runbook](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/ops/accesslobby.md)) | Your status file already names this. Decide between one sign-in address for all brands and one registration for each, and ask AccessLobby which its production supports today, not only its main branch |
| How are pages made? | DonLoft is a static web app. That suits a private workspace | **Do not copy this.** A shop that finds its brand at run time and must be found by search engines needs pages made on the server, or built for each brand |
| Where does it run? | We planned for an empty server and found a shared one, managed by a platform. The service name `api` clashed with another app ([PR 22](https://github.com/WB-DevWorld/DonLoft/pull/22)) | Look first, change nothing: ports, names, disk, who manages it. Use names such as `storefront-web` |

## Lessons that fit a shop

### 1. An error is not an empty answer
A temporary failure was read as "nothing is shared", and copies were deleted ([PR 53](https://github.com/WB-DevWorld/DonLoft/pull/53)).
**For the storefront:** keep "no stock", "no delivery here" and "could not ask" apart. Never empty a basket or hide a product because Medusa did not answer. Say so and offer to try again.

### 2. Two reads can belong to two versions
A page showed one version's name with another's contents ([PR 51](https://github.com/WB-DevWorld/DonLoft/pull/51)).
**For the storefront:** the price, stock and delivery promise a person agrees to must be the ones charged. Let the server check them again when the order is placed. If they changed, show the change and ask; do not charge the new amount silently.

### 3. People press twice, and answers get lost
A resent request stored and counted a second file ([PR 60](https://github.com/WB-DevWorld/DonLoft/pull/60)).
**For the storefront:** give each checkout attempt a repeat key and find out how Medusa and the payment provider treat repeats. Test: answer lost after payment, two tabs, two presses, the same payment message twice.

### 4. Stored copies can reach the wrong person
After a failed sign-in, DonLoft could show the previous account's file list on that device ([PR 41](https://github.com/WB-DevWorld/DonLoft/pull/41)).
**For the storefront:** an installable app keeps data on the device. Include the brand in every cache key. Never keep baskets, addresses, orders or signed-in pages in a shared cache or offline store. Test with two brands and two accounts in one browser.

### 5. Lists stop quietly
Two lists ended at 200 without a word ([PR 41](https://github.com/WB-DevWorld/DonLoft/pull/41), [PR 74](https://github.com/WB-DevWorld/DonLoft/pull/74)).
**For the storefront:** test products, categories, orders and brands with more than one page of rows. If one page fails, the list was not read.

### 6. Messages between systems arrive late, twice or not at all
Events were written for days before anything sent them ([PR 48](https://github.com/WB-DevWorld/DonLoft/pull/48)). A browser test that failed now and then was a real fault ([PR 71](https://github.com/WB-DevWorld/DonLoft/pull/71)).
**For the storefront:** check the signature of each incoming message, accept repeats, and compare with the owner of the fact on a schedule. Treat a flaky test as a fault until shown otherwise.

### 7. Logs hold private things by default
Full addresses with share-link tokens and sign-in codes were in the logs of the app and of the web server in front ([PR 58](https://github.com/WB-DevWorld/DonLoft/pull/58)).
**For the storefront:** log the route pattern, brand, status, time and a request number. Never the return address of a payment or sign-in with its values, and no customer details.

### 8. A green check can be about the old version
The staging check passed whether or not the new code was deployed ([PR 77](https://github.com/WB-DevWorld/DonLoft/pull/77)).
**For the storefront:** let the health answer name the version. With many brands on one deployment, check one page of every live brand after each release: one release changes all of them.

### 9. Test servers can be too friendly
Our first storage test server did not check signatures ([PR 49](https://github.com/WB-DevWorld/DonLoft/pull/49)).
**For the storefront:** test against a real Medusa of the version you will use, and the payment provider's own test mode. Until then write "tested against a stand-in".

### 10. A backup counts once it is restored
A failed backup was kept as an empty file and reported as a success ([PR 46](https://github.com/WB-DevWorld/DonLoft/pull/46)).
**For the storefront:** baskets and orders are Medusa's. What you own is brand settings, addresses and content. Restore those on a schedule, and give the dashboard a way back to the previous settings.

### 11. Parallel work needs an order
Three finished pull requests changed the same files, and each merge sent the others back through slow checks. Two migrations got the same number.
**For the storefront:** one owner for each shared file, reserved numbers, an agreed merge order. Do not let one page file grow: ours reached 2,739 lines and is still hard to split.

### 12. Look in every team's status file for your own name
DonLoft's first launch report missed that Tool Tracker was waiting for it.
**For the storefront:** you already ask teams to write "Complicated-Storefront". Keep searching for that name each round, and for "storefront" too.

## Added on 25 December

You may already do some of this. We read your documents, not all of your code.

### 13. A copy for errors can cost the customer more than the error
When no small picture existed, our lists quietly downloaded the whole photo ([PR 128](https://github.com/WB-DevWorld/DonLoft/pull/128)).
**For the storefront:** open a category page with a very large product photo and no ready sizes, and look at how many kilobytes a phone loads. Show an empty box sooner than a photo of 8 MB.

### 14. A page that asks once at the start can stay dead
Our sign-in button stayed grey when one early answer was missing, and a refused account could only be refused again ([PR 120](https://github.com/WB-DevWorld/DonLoft/pull/120)).
**For the storefront:** open the basket, the payment page and sign-in with Medusa and AccessLobby switched off. Each needs a sentence and a next step, and should ask again by itself.

### 15. A restore can undo what a person decided
Links that people had closed opened again after a restore, and with the whole database lost nothing knew what had been closed ([PR 125](https://github.com/WB-DevWorld/DonLoft/pull/125)).
**For the storefront:** list what may only go one way: a shop closed, a page taken down, a permission removed, consent withdrawn. Decide for each what a restore does.

### 16. Break the check once
Our check of staging was green although its script had found a fault, because the output went through `tee` ([PR 120](https://github.com/WB-DevWorld/DonLoft/pull/120)).
**For the storefront:** in each workflow with a `|` after a command that matters, use `set -o pipefail`, and see it fail once on purpose.

### 17. Two "delete after N days" can contradict each other
Old copies of moved files were to go after 15 days, while backups that point at them were to live for 90 ([PR 126](https://github.com/WB-DevWorld/DonLoft/pull/126)).
**For the storefront:** put the times side by side: release images, settings history, kept pictures, backups, and what the privacy page promises.

### 18. Rehearse the failure of each step of a release
Compose stopped our old API before the backup ran, so a failed backup meant an outage. Only a rehearsal showed it ([PR 124](https://github.com/WB-DevWorld/DonLoft/pull/124)).
**For the storefront:** you release finished images and keep the last one running, which is better. Try the same for the steps that change the dashboard's database.

## Added on 26 December

### 19. Ask whose data a customer holds for others
DonLoft kept connected apps apart, but not the shops inside one app. In a rehearsal, code working for one shop opened another shop's return photo when given its ID ([PR 139](https://github.com/WB-DevWorld/DonLoft/pull/139)).
**For the storefront:** rehearse with two shops everywhere something is found by its ID: orders, returns, uploads, customers, exports. Ask for the ID of one inside the other, and expect "not found".

### 20. Put the time limits of one journey side by side
New people had 10 minutes to come back from AccessLobby, and the link in its email works for 30. AccessLobby found the same in its sign-in kits, and that sent us to look.
**For the storefront:** write down the limits a shopper passes: the basket, the payment page, the payment provider, a reserved order, sign-in, the order link. Whoever waits must wait at least as long as the step they wait for may take.

### 21. Silence is an answer too
DonLoft can now start closing an account because another system says that the person left. Only the clear word does it, and files go only when it is said a second time, a month later. No answer, an error and "unknown" delete nothing ([PR 134](https://github.com/WB-DevWorld/DonLoft/pull/134)).
**For the storefront:** decide the same for a product, price or shop that is missing from an answer. Hiding it for an hour can be undone. Deleting its page and address can't.

### 22. Never show an identifier as a name
DonLoft used the username when a name was missing. Then AccessLobby's username became the email address ([PR 140](https://github.com/WB-DevWorld/DonLoft/pull/140)).
**For the storefront:** look for every "name, or else …" on pages other people see, such as reviews, referral partners and staff lists.

## Added on 29 December

### 23. A connection inside a transaction needs its own listener
Our server program ended when PostgreSQL restarted. Listening for errors on the pool covers only connections that nobody uses at that moment ([lesson 57](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/knowledge/LESSONS_LEARNED.md#57-an-unused-database-connection-can-end-the-whole-program)). Matlao and AccessLobby found the same.
**For the storefront:** `backend/src/platform/database.ts` listens on the pool, and we saw no listener on the connection that `whole()` borrows. We read it and did not try it. On a practice database, end one connection by hand in the middle of a transaction, and look whether the back end is still there.

### 24. A time limit doesn't make an answer true
To open faster, we asked for a list ahead of time and allowed the answer for 15 seconds. A file added in those seconds was missing from the list ([PR 161](https://github.com/WB-DevWorld/DonLoft/pull/161)).
**For the storefront:** where a basket, price or stock is kept or fetched early, let every change by the customer empty it. Test with a change in the first second.

### 25. "Never replace" must accept the same copy twice
Our copies off the server may not be replaced, so sending an unchanged one again stopped the whole copy ([PR 159](https://github.com/WB-DevWorld/DonLoft/pull/159)).
**For the storefront:** run your copies to a second provider twice in a row with nothing changed in between.

### 26. Two steps at once in a test hide what lies between them
A window opened behind another one. The test pressed Back twice, found both closed, and passed ([PR 156](https://github.com/WB-DevWorld/DonLoft/pull/156)).
**For the storefront:** in the journeys through basket, sign-in and payment, look at the page after every step, and check which window is in front.

The reasons and more lessons, also about working with other teams and with the owner, are in [DonLoft's lessons](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/knowledge/LESSONS_LEARNED.md). All teams share news in [POII issue 446](https://github.com/WB-DevWorld/POII/issues/446).

## If we started again

1. One real journey before the second screen.
2. Who owns each record before sharing, prices or a dashboard.
3. Everything that waits for others first: addresses, registrations, accounts, legal texts.
4. The wrong path tested first where it touches money or private data.
5. An outside review after the first full journey, and a real person on a phone soon after.
6. A small invited opening before a public one.

## What you can read and adapt

| Part | Where in DonLoft |
| --- | --- |
| AccessLobby sign-in with the session kept on the server | [`api/src/oidc.ts`](https://github.com/WB-DevWorld/DonLoft/blob/main/api/src/oidc.ts), [runbook](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/ops/accesslobby.md) |
| Repeat keys for changes | [`api/src/idempotency.ts`](https://github.com/WB-DevWorld/DonLoft/blob/main/api/src/idempotency.ts) |
| Signed messages with retries | [contract](https://github.com/WB-DevWorld/DonLoft/blob/main/docs/30-webhooks.md) |
| Rehearsing production on a throwaway computer | [`deploy/production/rehearse.sh`](https://github.com/WB-DevWorld/DonLoft/blob/main/deploy/production/rehearse.sh) |
| A check that staging runs the newest version | [`scripts/staging-smoke.sh`](https://github.com/WB-DevWorld/DonLoft/blob/main/scripts/staging-smoke.sh) |
| Accessibility checks that allow no new problem | [`tests/e2e/accessibility.mjs`](https://github.com/WB-DevWorld/DonLoft/blob/main/tests/e2e/accessibility.mjs) |

**Do not plan on DonLoft for brand pictures yet.** It has no production service, and no real app has stored files in it. If you want that later, write it in your status file with the name "DonLoft".

## What we have not proven

Real customers, payments, search engines, more than one brand, and AccessLobby app sign-in with a real app. Load was tested on one computer only. We have no lessons on these, only opinions, and have left them out or marked them as recommendations.

## Rounds

| Date | Added |
| --- | --- |
| 23 December 2026 | First version, from DonLoft at [`b077e7a`](https://github.com/WB-DevWorld/DonLoft/commit/b077e7a) |
| 25 December 2026 | 13 to 18, from DonLoft at [`b017a5f`](https://github.com/WB-DevWorld/DonLoft/commit/b017a5f). Older facts brought up to date |
| 26 December 2026 | 19 to 22, from DonLoft at [`4c8fdae`](https://github.com/WB-DevWorld/DonLoft/commit/4c8fdae) |
| 29 December 2026 | 23 to 26, from DonLoft at [`73c3235`](https://github.com/WB-DevWorld/DonLoft/commit/73c3235) |
