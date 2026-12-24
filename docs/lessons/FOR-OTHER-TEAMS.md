# For other teams: what to take from this project

For a team that starts something similar: a shop, a platform for several brands, or a product built by several people and AI agents at once. Taken from what happened here up to 24 December 2026. The cases behind it are in [lessons learned](../../LESSONS_LEARNED.md).

**Read it as advice.** The patterns below are **VERIFIED** as built and tested here. None has served a real customer yet, because the shop is only on staging.

## Holds for any project

| Do | Because |
|---|---|
| Write down which system owns each fact, on the first day | Most arguments about design were really about who owns a price, a stock count or a person |
| Freeze what was sent to be paid, and make "finish the order" safe to repeat | Customers change baskets, close browsers and press twice |
| Run the few most important flows on the real code of the systems you depend on, in every pull request | Our stand-in was wrong in three ways that no other test showed |
| Break each new check on purpose once | A check that never looked also reports success |
| Give each area its own files: settings, words, tests | Shared lists are where parallel work collides |
| Use exact words for progress: built, merged, deployed, tested, accepted | "Done" meant five different things |
| Release by moving a pointer to a built image, and keep the last one running | Going back is then a switch, not a new build |
| Build a new feature switched off, and merge it | Sign-in, payment and the dashboard could be merged and tested without risk to customers |
| Run your own instructions on an empty machine | Ours didn't work as written |

## Avoid

- A path under somebody else's website, if a host name of your own is possible.
- Brand names, addresses or colours in code, even "for now". A test here fails when one appears.
- A second copy of prices or stock "for speed". Keep an answer for seconds, and ask again before payment.
- One question to the owner that holds two decisions.
- Any file in a public repository that nobody can read.
- Waiting for a fixed number of seconds in a browser test.
- Assuming a feature of an outside service is in your plan.

## Patterns you can copy

Each is small and stands mostly alone. The repository has no licence yet, so teams outside the owner's companies must ask first.

| Pattern | Where | Needs changing for you |
|---|---|---|
| One app for many brands: a record found by host name and path | `src/lib/resolve.ts`, `src/lib/config.ts` | The fields of the record |
| Kept answers that renew in the background and are never used past a limit | `src/lib/keep.ts` | Nothing |
| Signed cookies limited to a brand, a purpose and a country | `src/lib/session.ts` | The purposes |
| A basket that is never changed once it is at the payment page | `src/lib/settle.ts` | The calls to your shop system |
| A content security policy with a new nonce for each page, and forms only from your own pages | `src/proxy.ts` | The payment hosts |
| Settings published from a dashboard that the shop can live without | `src/lib/published.ts`, [explained](../architecture/PUBLISHED-SETTINGS.md) | The guard list |
| Two copies behind a router, the newest healthy one answering | `deploy/compose.yml`, `deploy/release.mjs` | Names and memory |
| A rehearsal of a release with the real image and router | `tests/release/rehearse.mjs` | The pretend neighbours |
| A Worker that hands one path of a website to another server, with a switch | `edge/worker.mjs` | Three settings |
| A check that nothing private is in a public repository | `scripts/check_public_safe.py` | The allowed names |
| A check that documents match the files | `scripts/check_docs.py` | The list of folders |
| A design per brand as one stylesheet, loaded only by its shops | [Designs](../architecture/DESIGNS.md) | The designs |
| An audit that reads a running shop the way a search engine does | `scripts/seo-audit.ts` | Little |

## Only true here

Don't copy these without the same reasons.

- The shop under `/intl`, and everything done for it: the Worker, the shared host name, the assets on another address. The reason is one website's standing in search.
- Medusa fields that begin with `cetech_`, and delivery choices whose codes end in `-delivery`.
- Payment through Paystack, a bus station as a delivery address, and prices "about" in local money. The reason is the first market.
- Next.js answering every page from memory for seconds. The reason is a price that changes in ERPNext and must show within about a minute.

## Standards worth taking over

Chosen because a check enforces them here, so they cost little to keep. The full review is in [standards](../quality/STANDARDS.md).

1. WCAG 2.2 AA, checked in a real browser on every change, with an order made by keyboard alone.
2. Limits for speed and weight that fail a pull request.
3. Settings from the environment, names of secrets in records, and values never.
4. A high-risk dependency fails the build.
5. A decision record for each choice that is costly to turn back.

## Steps to start a similar project

1. **Settle first:** who sells, who is paid, the public address, how a person signs in, and who owns each fact. [Starting well](delivery-engine/STARTING-WELL.md) and [what the ERPNext team would settle first](../from-erpnext-team/START_HERE.md) are the best pages on this that we were given.
2. **Protect `main`** and make the checks required, before the first store code. **RECOMMENDED:** we have green checks before each merge as a rule, not as a lock.
3. **One brand, one product, one test order** from page to books.
4. **A second, very different brand by settings only.** If it needs code, repair that now.
5. **Then split the work by area,** with an owner and a file for each.
6. **A place to run it by the second day.** Ours came about twelve hours after the first commit, and a rehearsal had made it a matter of settings.

**You need:** somebody who can decide about money and suppliers within hours, access to DNS and hosting, a test account at the payment provider, a sandbox of each system you depend on, and a public or private repository chosen on purpose.

## A short handover for a new person or agent

1. Read [AGENTS.md](../../AGENTS.md), then [the project](../overview/PROJECT.md).
2. Start the shop with [the development guide](../engineering/DEVELOPMENT.md).
3. Find your area in [areas and owners](../architecture/AREAS-AND-OWNERS.md) and read that area's page.
4. Read [known issues](../plan/KNOWN-ISSUES.md) before you report one.
5. Follow [documentation maintenance](../../DOCUMENTATION_MAINTENANCE.md) in your first pull request.
