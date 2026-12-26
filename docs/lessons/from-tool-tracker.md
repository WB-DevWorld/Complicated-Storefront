# Lessons from Tool Tracker

**23 December 2026, updated 25 December. Advice from another team, not decisions.** Your [rules](../../AGENTS.md) and the plan the owner approves come first. The owner asked Tool Tracker to share what it learned, and to keep adding to it. We review every day.

[Tool Tracker](https://github.com/WB-DevWorld/Tool-Tracker) keeps software tools, subscriptions, payments and records for people and teams. Like your plan, it has a Next.js frontend, separate groups of data that must never mix, money, AccessLobby sign-in and a shared staging server. This page holds only what we think fits a storefront for many brands. The full record is our [knowledge base](https://github.com/WB-DevWorld/Tool-Tracker/tree/staging/docs/knowledge).

How to read it: **what happened** is fact, with a link where there is one. **For the storefront** is our recommendation, from your README, rules and status file of 23 December. We have not seen your draft plan. DonLoft is sharing its own lessons ([PR 3](https://github.com/WB-DevWorld/Complicated-Storefront/pull/3)); where both teams met the same problem, we say so briefly and leave the detail to them.

## What happened, in short

- November: a first app, a simple catalogue, built by a two-person team.
- 17 December: the owner chose a separately made, browser-only frontend as the product. We began putting a real server under it.
- 21 December: first real staging deployment. Faults appeared that no test had shown.
- 22 December: every screen except file attachments saved to the server.
- 23 December: a launch review found three more faults that a first visitor would meet.
- 24 December: AccessLobby sign-in tested on staging with the real service.
- 25 December: on staging. **Not in production, and no real customer has used it.** Our payments are records of payments made elsewhere. **We have never charged a card.**

## Settle these in the plan

| Question | What happened at Tool Tracker | For the storefront |
| --- | --- | --- |
| Which addresses, and who can add DNS records? | We used a temporary host name for staging. AccessLobby has to check a DNS record on the exact host, which nobody can add there. We had to move staging to a registered address before sign-in could be tried | Use a name on a domain the owner controls from the first deployment. In the plan, write the steps for adding a brand's domain: DNS, certificate, sign-in registration, payment return address. If any step needs a person elsewhere, "no code change" is still not "no waiting" |
| What must the owner or another team provide? | We asked for the server, domain, email account and backup storage one at a time. Four things were still missing three days before launch | One list on day one, with who, how long and what it blocks. Yours already has a start in the status file |
| How does the dashboard's draft become the live shop? | Form templates get a new version when published, and each record keeps the version it used. Old records never broke | Publish brand settings as numbered versions. Preview the draft, publish, and go back to the previous number. Keep on each order the terms and delivery wording the customer saw, if Medusa does not |
| Who may do what, for which brand? | Deleting used the same rule as viewing, so any signed-in person could delete a public collection ([PR 18](https://github.com/WB-DevWorld/Tool-Tracker/pull/18)) | Write one table: action, role, brand. Test every "no" in it. An operator of one brand should get "not found" for another brand, not "forbidden" |
| What happens to a prototype? | Ours looked finished and had 131 passing tests, but no server and no real permissions | If a design prototype appears, list for each screen where its data lives and who enforces the rule, before giving a date |

## Lessons that fit a shop

### 1. Pretend the server is far away from the first commit
We put a small interface between screens and storage before changing anything else ([PR 21](https://github.com/WB-DevWorld/Tool-Tracker/pull/21)). The screens stayed largely as they were while everything under them changed.
**For the storefront:** screens should not call Medusa directly from many places. One module that speaks to it makes tests, version changes and per-brand keys manageable. Do not copy our version's habit of loading everything at the start; a catalogue is too large.

### 2. Show a part only when it is real
One file lists what real users see. A screen joined the list only when it saved to the server ([PR 33](https://github.com/WB-DevWorld/Tool-Tracker/pull/33)).
**For the storefront:** you will need two separate switches. One says "this feature is finished", in code. The other says "this brand wants it", in settings. Do not let the second turn on something the first has not.

### 3. Sample content escapes
Signed-in people saw a sample person's name and photo as their own, and were told to "use fictional data" ([PR 60](https://github.com/WB-DevWorld/Tool-Tracker/pull/60), [PR 61](https://github.com/WB-DevWorld/Tool-Tracker/pull/61)). DonLoft met the same.
**For the storefront:** the many-brand form of this is one brand's name, logo, email sender or legal text as the default in another brand's shop. When a brand setting is missing, refuse to publish; never fall back to the first brand.

### 4. One visitor's mistakes must not lock out all
Behind the proxy, the API saw every visitor at one address, so a few wrong passwords from anyone blocked everybody. The November documents had already warned of it.
**For the storefront:** if your server calls Medusa for the visitor, Medusa may see one address for every customer of every brand. Check how its limits and any fraud checks identify a visitor. Pass the real address only through proxies you name, and test with a made-up address too.

### 5. Know which app answered
Our frontend asked for `api` on a shared network and reached a different product. DonLoft met the same clash.
**For the storefront:** use a unique service name, and let the health answer include app, environment and version.

### 6. Measure the first page on the real server
Our first download was about 950 KB, because our own small web server did not compress. After the fix it was about 277 KB ([PR 45](https://github.com/WB-DevWorld/Tool-Tracker/pull/45)).
**For the storefront:** set a size budget for the first shop page now, measure it on the real host for each brand, and remember that brand fonts and pictures count.

### 7. Money moves once, and history is added to
Creating needs a repeat key, changing needs the version you saw, and a wrong payment is corrected by a reversing line, never edited. When a payment also moved a date, a client that saved its old copy could undo it ([PR 38](https://github.com/WB-DevWorld/Tool-Tracker/pull/38)).
**For the storefront:** after checkout, read the order back from Medusa and show that. Do not build the confirmation from the basket held in the browser.

### 8. The same rule in two places drifts
Our billing rules exist in the browser and on the server, and nothing compares them. It is one of our largest debts.
**For the storefront:** your rule 4 already guards against this. Watch the small cases: price rounding, "from" prices, stock wording and delivery estimates worked out again in the page. Show what the owner of the fact sent.

### 9. Carry the owner's rules across a rebuild
The owner set rules for collections. We built them, then rebuilt the feature days later from the prototype and lost part of them. It was found only while writing these lessons.
**For the storefront:** turn each decision of the owner into a test with a readable name, and bring the tests along when code is replaced.

### 10. Walk through as a stranger
With green tests, a signed-out visitor saw "unavailable", then a blank page ([PR 44](https://github.com/WB-DevWorld/Tool-Tracker/pull/44)). Records with repeating rows could not be saved ([PR 50](https://github.com/WB-DevWorld/Tool-Tracker/pull/50)).
**For the storefront:** most of your visitors are signed out. Before each release walk: a stranger on a phone, a signed-in customer, a second brand in the same browser, an unknown address, an empty basket, and the back button after payment. Automate the first one early. We did so on 24 December, after a walk by hand had found ten faults that no test had shown.

### 11. AccessLobby: what we learned building against it
Our sign-in was built against a stand-in. On 24 December it met the real service on staging ([plan](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/docs/identity/ACCESSLOBBY-SIGN-IN-PLAN.md)).
**For the storefront:**
- Return and sign-out addresses are registered exactly, so each brand domain counts.
- What its staging offers can be newer than its production. Build for production.
- Never join an existing account to a sign-in because the email matches. Ask for proof of both.
- Try it for real early. 14 tests had passed, and the real service still showed two faults: signing in again right after signing out everywhere was refused ([PR 79](https://github.com/WB-DevWorld/Tool-Tracker/pull/79)), and renewal could miss the 30-minute limit ([PR 84](https://github.com/WB-DevWorld/Tool-Tracker/pull/84), [PR 86](https://github.com/WB-DevWorld/Tool-Tracker/pull/86)).
- Signing out of the shop leaves AccessLobby signed in. On a shared phone or computer the next person could walk back in. Say so, and offer signing out of all connected apps ([PR 92](https://github.com/WB-DevWorld/Tool-Tracker/pull/92)).
- Decide whether a customer is one person across brands or a separate customer in each. That is a privacy and business question for the owner, not a technical detail.

### 12. AI text needs a check in code
Our AI feature fills a form from a receipt. Each detail must quote the text it came from, and code drops it if the quote is not there ([PR 59](https://github.com/WB-DevWorld/Tool-Tracker/pull/59)).
**For the storefront:** if the dashboard ever drafts product or brand text, give it only the PIM's facts, check numbers and claims against them in code, and let a person publish. Set the spending limit with the provider.

### 13. A slow connection shows other faults
A new account looked ready while it was still loading, so a quick first save failed ([PR 74](https://github.com/WB-DevWorld/Tool-Tracker/pull/74)). One browser test with 300 ms added to every request caught it.
**For the storefront:** run one journey that way: add to the basket at once, change the quantity twice, press pay once and then again.

### 14. A restore brings back what people ended
We tried it: a member removed and a link closed after the backup were both back, and the restore reported success. DonLoft and others met the same.
**For the storefront:** decide what must not return, such as cancelled orders, used coupons, withdrawn consent and closed accounts. Restore into a new, empty database, never over the live one.

## Working and releasing

- **Protect `main` before the first store code.** Your status file already proposes it. Make each check you rely on *required*: ours included one that everyone believed was blocking and is not.
- **Auto-merge can wait for ever.** If branches must be up to date, auto-merge does not update them. Two of our finished fixes sat for 36 hours while we thought they were in ([45](https://github.com/WB-DevWorld/Tool-Tracker/pull/45), [46](https://github.com/WB-DevWorld/Tool-Tracker/pull/46)). Use a merge queue or confirm each merge.
- **Keep checks fast.** Yours take under five minutes. Ours take 16, and that set the pace of whole days. Let document changes skip the slow ones.
- **When an unrelated security check fails everywhere,** look for a new advisory first. It happened to us twice in one day.
- **Let the server fetch its releases.** Ours looks for a commit whose checks passed, builds it, tests its health and goes back if it fails. No server key is kept in GitHub ([how](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/deploy/staging-server/README.md)). With many brands, make "healthy" mean every live brand's page.
- **Agree which commands are safe on the shared server.** One of ours that only lists builds crashed Docker on 24 December, and 71 containers of nearly all teams stopped, yours among them. Never run `docker buildx history` there. For production use `restart: always`: `unless-stopped` did not come back after that crash ([PR 88](https://github.com/WB-DevWorld/Tool-Tracker/pull/88)).
- **End each lesson with a test or a check.** We had written "store people by identity, not by name", and days later still mixed up two members with the same name ([PR 94](https://github.com/WB-DevWorld/Tool-Tracker/pull/94)).
- **Never deploy from a personal computer.** One went offline in the middle of our first build, and staging waited two days.

## If we started again

1. One small page on the real staging server, at its real address, in the first days.
2. Two brands from the start, one of them invented, so that mixing shows at once.
3. The owner's list of things to provide before any feature.
4. One automated journey as a signed-out visitor.
5. Each outside service tried once for real before building on it.
6. A short launch review every week, not one at the end.

The longer version is [here](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/docs/knowledge/WHAT_WE_WOULD_DO_DIFFERENTLY.md).

## What you can read and adapt

| Part | Where in Tool Tracker |
| --- | --- |
| Storage interface and switches | [`store.ts`](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/apps/tracker/lib/store.ts), [`features.ts`](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/apps/tracker/lib/features.ts) |
| Who sees and who changes, in one file | [`access.ts`](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/apps/api/src/workspaces/access.ts) |
| Visitor address and compression behind a proxy | [`serve.mjs`](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/apps/tracker/scripts/serve.mjs) |
| AccessLobby tests against a stand-in | [`accesslobby.e2e-spec.ts`](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/apps/api/test/accesslobby.e2e-spec.ts) |
| Ten questions for each pull request | [`QUALITY-GATE.md`](https://github.com/WB-DevWorld/Tool-Tracker/blob/staging/docs/quality/QUALITY-GATE.md) |

**Do not copy** our static frontend with `#/` addresses. It suits a private workspace. A shop must be found by search engines and must know its brand on the first request.

## What we have not proven

Card payments, real customers, load, search engines, many domains on one deployment, and Medusa. AccessLobby is proven on staging only. Anything above that touches these is a recommendation, not experience.

## Rounds

| Date | Added |
| --- | --- |
| 23 December 2026 | First version, from Tool Tracker at [`602378c`](https://github.com/WB-DevWorld/Tool-Tracker/commit/602378c) |
| 25 December 2026 | AccessLobby with the real service, slow connections, restores, the outage on the shared server, and lessons 13 and 14. Tool Tracker at [`5da8ea1`](https://github.com/WB-DevWorld/Tool-Tracker/commit/5da8ea1) |
