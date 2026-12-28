# Lessons from POII

**23 December 2026, added to on 25 December. Advice from another team, not decisions.** Your [rules](../../AGENTS.md) and the plan the owner approves come first. The owner asked POII to tell you what it did, what it learned and what it would do differently, and to add to it about every three days.

[POII](https://github.com/WB-DevWorld/POII) keeps what a person decided, with its sources, for people and AI assistants. It is a Next.js web app that installs on a phone, with its own API and PostgreSQL. It signs in through AccessLobby and is deployed with Dokploy. You plan to use several of the same parts.

How to read it: **what happened** at POII is fact, with a link. **For the storefront** is our recommendation, made from your README, rules and status file of 23 December. They were written before your shop was built; [what is new](#new-on-25-december) was written after. DonLoft, Tool Tracker and Medusa have sent you lessons too. Where we met the same thing, we keep it short.

## What happened, in short

- **9 to 13 October:** the core journey, release rules, sign-in, optional AI, backups.
- **24 to 28 November:** first staging deploy, then automatic deploys after each merge.
- **30 November to 7 December:** the scope grew. Reading, imports, folders, people, offline use, a connector for assistants, chats.
- **12 to 17 December:** nearly every page redrawn after a clickable prototype.
- **17 to 21 December:** staging's API was down for about four days because of one wrong setting.
- **21 to 23 December:** repairs, limits on what each page may load, and nine optional features built but not merged.
- **On 23 December:** 341 changes merged, and staging works. **Production has never been set up.** Nobody outside the project has been watched using it. Take these as lessons from a team that has built a lot and launched nothing yet.

## New on 25 December

You now run a shop on staging and open soon, so these are about opening, going back and working at the same time. We have read your documents, not your code, so you may do some of this already.

1. **A restore brings back what people deleted.** Another team tried it on a copy. After a restore, a deleted source was there again, and a private mark made after the backup was gone ([436](https://github.com/WB-DevWorld/POII/pull/436)). **For the storefront:** after restoring any store you keep, repeat what was deleted, withdrawn or taken down since that backup, before the shop opens again. Pictures and published settings count too.
2. **Practise going back with the newer data in place.** Our previous version ran well on the newer database. The backup it then made said "succeeded" and left out everything it did not know ([441](https://github.com/WB-DevWorld/POII/pull/441), still open). **For the storefront:** when you practise going back, also make a copy with the older version and restore that copy.
3. **A test that passes the second time has still found something.** You learned this too ([your lesson](../../LESSONS_LEARNED.md#a-test-that-fails-now-and-then-had-found-a-real-fault)). Ours was about saving. Two sends of the same thing count as one if they fall in the same ten minutes. Once they fell on either side of a ten-minute mark, and it was saved twice ([444](https://github.com/WB-DevWorld/POII/pull/444), still open). **For the storefront:** look for any repeat key made from the time. Make it from the basket or the attempt instead.
4. **Work on one computer does not exist for anyone else.** Four features were reported as unfinished, one as not started. They had been built a week before, on 42 branches that nobody had pushed. Push every branch the day it is made.
5. **Do not let one computer be the only way to merge.** On 25 December ours was offline all day, and a repair that had passed every check waited. **For the storefront:** before the opening, try once that a second person or place can release, go back and close payment.
6. **Silence is not agreement.** We asked all teams to review a proposal. Three voices answered, and nobody answered the draft that followed ([issue 434](https://github.com/WB-DevWorld/POII/issues/434)). Ask each team by name for one thing, and write down who was not heard.

## Settle these in the plan

| Question | What happened at POII | For the storefront |
| --- | --- | --- |
| When does production first exist? | Left to the end. Three days before launch it had never been deployed to | Make an empty shop page on the real production path your first milestone, with a backup and a restore |
| What may one page load? | No limit at first. Search could make about 150 calls to the API, and nearly every page had to be changed ([379](https://github.com/WB-DevWorld/POII/pull/379), [395](https://github.com/WB-DevWorld/POII/pull/395)) | Agree a limit for calls, rounds and kilobytes before the first page. POII's is 6 calls, 2 rounds and 150 KB of data. A product list needs prices, stock and delivery without asking once per product |
| Which settings may stop the shop? | One refused sign-in value stopped the whole API ([383](https://github.com/WB-DevWorld/POII/pull/383)) | Sort settings into required and optional. With brands set up from a dashboard, go one step further: a wrong setting for one brand must never affect another brand |
| Who has seen it before it is built? | Pages were built from sketches, then most were redrawn after a prototype | Show the owner a clickable prototype of two brands and of the operator's dashboard first. Let one shopper and one operator try it |
| What is the smallest first release? | The scope grew three times. 30 changes were open at once near the launch | One brand, one address, one paid test order. Put the second brand next, because it proves the idea |
| Who may approve what? | A written rule was not enough: the first sensitive change was merged without approval ([10](https://github.com/WB-DevWorld/POII/pull/10), [35](https://github.com/WB-DevWorld/POII/pull/35)) | Protect `main` and let the system require the owner's review for money, sign-in and customer data. Your status file already proposes the first part |

## Using AccessLobby

You have named it as a dependency. This is where our experience is closest to yours.

1. **Its contract moved.** We finished an adapter in October and rebuilt much of it in December ([298](https://github.com/WB-DevWorld/POII/pull/298), [316](https://github.com/WB-DevWorld/POII/pull/316), [372](https://github.com/WB-DevWorld/POII/pull/372)). Read their current guide when you start, write its version into your decision, and ask what is about to change.
2. **A mock proved only our half.** More than fifty tests passed. The first real environment showed two faults within a day. Make one real sign-in on staging before you build anything on top.
3. **Our settings never arrived.** They were set in Dokploy, but the Compose file lists each variable by name, and these were missing ([378](https://github.com/WB-DevWorld/POII/pull/378)). Let a check compare what the code reads with what the file passes.
4. **Staying signed in needs a client secret.** Without one a sign-in cannot be renewed, and ends early. It needs a step on both sides, so ask for it with the registration.
5. **Test the way out as well.** Signing out of one app, signing out of all apps, and access withdrawn while someone is using the shop are three different paths. We have checked the first two with a real person, not yet the third.
6. **Keep the shop working without it.** POII still has its own sign-in when AccessLobby is off. For you, browsing and the basket should not need sign-in to be up.

## Lessons that fit a shop

### 1. Plan for the answer that never arrives
A mark was saved, the answer was lost, and pressing again saved it twice. The page also said "Not sent", which nobody could know ([405](https://github.com/WB-DevWorld/POII/pull/405) and [408](https://github.com/WB-DevWorld/POII/pull/408), both merged on 24 December).
**For the storefront:** show three results for an order: placed, not placed, and not confirmed. For the third, say how to find out, and never invite a second payment. Claim the repeat key before the work starts, not after ([275](https://github.com/WB-DevWorld/POII/pull/275)).

### 2. When two settings meet, the stricter one wins
Text marked private was already stored without the mark. The import kept the old copy and silently dropped the choice ([114](https://github.com/WB-DevWorld/POII/pull/114)).
**For the storefront:** decide now what happens when a platform rule, a brand's setting and a customer's choice disagree, for example on marketing consent. Test it, and tell the person.

### 3. One rule decides a status, everywhere
One list showed a decision as replaced while another showed it as current ([101](https://github.com/WB-DevWorld/POII/pull/101)).
**For the storefront:** order, payment and stock states come from their owner, translated once in one place. Two pages must not work them out separately.

### 4. Say when a list was cut
We cap every list, and search looks at a limited number of matches. The page says so ([250](https://github.com/WB-DevWorld/POII/pull/250), [256](https://github.com/WB-DevWorld/POII/pull/256)).
**For the storefront:** do the same for products and for the operator's order list, and offer a way to narrow it.

### 5. Measure at the size you promise
Search met its target with 100 MB of made-up text and missed it with 1 GB ([226](https://github.com/WB-DevWorld/POII/pull/226)).
**For the storefront:** write a generator for made-up brands and products early. Measure with the number of brands and products you expect, not with three.

### 6. Old addresses take a different path
After signing in through an old address, part of the menu was missing, because redirects had skipped a step that pages take ([394](https://github.com/WB-DevWorld/POII/pull/394)).
**For the storefront:** you will have domains, subdomains and paths for the same shop. Run the same journey through each kind of address, including straight after sign-in and after payment.

### 7. Styles can change on pages you did not touch
One new import changed the order of the style sheets on every page ([384](https://github.com/WB-DevWorld/POII/pull/384)).
**For the storefront:** this matters more with many brands. Keep a brand's look in tokens, avoid rules that depend on order, and compare pictures of two brands at three sizes.

### 8. Words for people, codes for programs
A page told every reader to change a setting by its internal name ([400](https://github.com/WB-DevWorld/POII/pull/400)).
**For the storefront:** shoppers never see a code. Operators see plain words first, with the code under a heading for technical details.

## Lessons for how you work

- **Automatic merges can start nothing.** GitHub starts no workflow after a merge made with the workflow's own token. Changes looked finished and never reached staging ([75](https://github.com/WB-DevWorld/POII/pull/75), [86](https://github.com/WB-DevWorld/POII/pull/86)).
- **Keep CI short.** Ours grew from under 5 minutes to about 40, and merges wait in line behind it. Split it into parallel jobs before it passes 15.
- **Ask for approval last.** A push after the approval cancels it, rightly. Update, test and review first.
- **A safety scan can block the repair.** During our outage the fix was merged, and then a new fault in the base image stopped it from being published ([388](https://github.com/WB-DevWorld/POII/pull/388)). Scan daily, and write down who may decide in an emergency.
- **Let the health page name the problem.** Ours now says which optional setting was refused, never its value. The last fault was then fixed in minutes.
- **The deploy server is shared.** On 23 December we stopped merging for about 50 minutes while another team updated production. Put your releases in your status file before they start and when they end.
- **A handover is done when the other side says so.** We lost five days to instructions that were written and never delivered.
- **Claim work before starting it.** Two of our changes were built twice.

## What we would do differently

1. Production in the first weeks, almost empty.
2. A prototype, tried by one newcomer, before the pages.
3. Limits on calls, page size and CI time from the start.
4. One real call to each outside service in the week its adapter is written.
5. A smaller first release, and only a few open changes at a time.
6. One list of settings, each required or optional, from which the rest is generated.

## Parts you can read

Ask the owner before copying code, because POII has no licence. All links are to POII's `main`.

| Part | Why it may help |
| --- | --- |
| [Sign-in through AccessLobby](https://github.com/WB-DevWorld/POII/blob/main/apps/api/src/adapters/accesslobby-oidc.identity.ts) and its [decision record](https://github.com/WB-DevWorld/POII/blob/main/docs/adr/0012-accesslobby-oidc-adapter.md) | Linking accounts, renewal, signing out |
| [Compose check](https://github.com/WB-DevWorld/POII/blob/main/infra/scripts/check_compose.py) | Fails when a service lacks a setting, or gets one it should not have |
| [Release policy](https://github.com/WB-DevWorld/POII/blob/main/docs/release-policy.md) | Which changes may merge alone, and which wait for the owner |
| [Staging deploy script](https://github.com/WB-DevWorld/POII/blob/main/infra/scripts/dokploy-deploy.mjs) | Drives Dokploy by exact image digest and prints no secret |
| [Page weight check](https://github.com/WB-DevWorld/POII/blob/main/apps/web/scripts/check-page-weight.ts) | A limit on JavaScript for each page, in CI |
| [Layout checks](https://github.com/WB-DevWorld/POII/blob/main/apps/web/test/screens.spec.ts) | Every page at 15 screen sizes |

## Only true for POII

Do not copy these without thinking: jobs inside PostgreSQL (your orders live in Medusa), pages that are never cached (yours should be, for each brand), one server for everything, and two approvals for each sensitive change.

## What we have not proven

- Nothing here has run in production or under real load.
- The faster pages were measured on a development computer, not on staging.
- We have never taken a payment, served several brands or been listed by a search engine. We have no experience to offer on those.

## The full record

[POII's lessons folder](https://github.com/WB-DevWorld/POII/tree/main/docs/lessons) holds the history of 18 tasks, the numbered lessons, the decisions looked at again, and the known problems. The lessons of 25 December are added there with POII's next merge.

## Changes to this page

| Date | What changed |
| --- | --- |
| 23 December 2026 | First version, from POII's `main` at `c6d5c75` |
| 25 December 2026 | Six new lessons, two repairs marked as merged, and the link to the full record. From POII's `main` at `5f56648` |
