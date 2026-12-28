# Standards

Which recognised standards and practices matter for this platform, how far it follows them, and what to do next. Reviewed on 24 December 2026 at `ea10edc`, by reading the code, the checks and the documents.

**This is our own reading, not an audit.** We hold no certificate and claim no compliance with any standard below.

**State:** *followed* where a check or the design enforces it · *partly* · *not started* · *not for us yet*. **Priority:** 1 before the first real customer, 2 in the first three months, 3 later.

## Summary

| Standard | State | Priority of the gap |
|---|---|---|
| [WCAG 2.2 AA](#wcag-22-aa) | Partly: automatic part followed | 1 |
| [OWASP Top 10](#owasp-top-10) | Partly | 1 |
| [OWASP ASVS](#owasp-asvs) | Partly, not checked line by line | 2 |
| [Privacy by design](#privacy) | Partly | 1 |
| [GitHub's own practices](#github-practices) | Partly | 1 |
| [Continuous integration and delivery](#continuous-integration-and-delivery) | Followed as far as staging | 1 |
| [Secure development and DevSecOps](#secure-development-ssdlc-and-devsecops) | Partly | 2 |
| [The Twelve-Factor App](#the-twelve-factor-app) | Followed, one part partly | 3 |
| [Infrastructure as code](#infrastructure-as-code) | Partly | 2 |
| [ISO/IEC 25010, product quality](#isoiec-25010-product-quality) | Used as a list of questions | 2 |
| [ISO/IEC 27001, information security](#isoiec-27001-information-security) | Not for this repository alone | 3 |
| [ISO/IEC/IEEE 12207, life cycle](#isoiecieee-12207-software-life-cycle) | Used as a list of questions | 3 |
| [SOLID, DRY, KISS](#solid-dry-and-kiss) | Followed in spirit | 3 |
| [Semantic Versioning](#semantic-versioning) | Not for us yet | 3 |
| [Conventional Commits](#conventional-commits) | Not used, on purpose | None |

## WCAG 2.2 AA

- **Why it applies.** Everybody must be able to buy, also without a mouse or with poor sight. Laws in some countries ask for it.
- **State: partly.** Axe finds no faults on the tested pages, on a phone and a desktop, in three designs. A whole order is made by keyboard alone, and nothing scrolls sideways at 320 pixels.
- **Evidence.** `tests/access/pages.test.ts`, in every pull request.
- **Gaps.** An automatic check finds only a part of the faults. Nobody with a screen reader has tried it. Account pages, staff-written pages and the other designs are not in the check on `main`.
- **Next (1).** Run it for every design. One person with a screen reader makes an order on staging.

## OWASP Top 10

- **Why it applies.** A public shop with money and personal data.
- **State: partly.**

| Risk | What is there | Gap |
|---|---|---|
| Broken access control | Signed cookies for one shop and purpose; roles in the dashboard, with tests | No outside test |
| Security misconfiguration | A strict policy for scripts, read-only containers, a refusal to start without a setting | The server's own set-up has not been reviewed here |
| Software supply chain | Exact versions, high-risk faults fail the checks | Outside actions in workflows follow a version tag, not an exact commit; no package inventory |
| Cryptographic failures | Standard HMAC and ES256 from known libraries; https | |
| Injection | React escapes text, staff text is never HTML, zod checks input, no database in the shop | |
| Insecure design | A payment return proves nothing; the dashboard can't open payment | |
| Authentication failures | AccessLobby holds passwords; short sessions | A real sign-in passed on AccessLobby staging (24 December 2026). Not tested on production |
| Integrity failures | Uploaded pictures checked by fingerprint; only green commits are released | Images are not signed |
| Logging and alerting | One line of JSON for each error, no personal data | **Nobody is called** |
| Exceptional conditions | "No answer" and "refused" are kept apart; a page says "we can't check", never a guess | |

- **Next (1).** Alerts, and an outside test before much money. (2) Pin actions to commits.

## OWASP ASVS

- **Why it applies.** It turns "secure" into a list that can be checked. Level 2 suits a shop with accounts.
- **State: partly.** Much of it is in [security and privacy](../security/SECURITY-AND-PRIVACY.md), but nobody has gone through it line by line. We don't claim a level.
- **Next (2).** Go through level 1, then level 2 for sessions, access and settings. Give the list to the outside tester.

## Privacy

- **Why it applies.** Names, phones, addresses. Customers from many countries, so more than one law.
- **State: partly.** The shop stores no customer data. Logs name nobody. No tracking. People are matched by a number.
- **Evidence.** [The table of personal data](../security/SECURITY-AND-PRIVACY.md#personal-data).
- **Gaps.** No privacy page, no agreed way to delete or hand over a person's data, no legal reading.
- **Next (1).** The privacy page and the way to answer a request, with the owner's lawyer.

## GitHub practices

- **Why it applies.** Everything goes through GitHub.
- **State: partly.** Pull requests with checks, a template, contribution and security pages, narrow rights for workflows.
- **Evidence.** `.github/`, [CONTRIBUTING.md](../../CONTRIBUTING.md), [SECURITY.md](../../SECURITY.md).
- **Gaps.** Rules for `main` are an agreement until the owner imports [the lock](../engineering/DEVELOPMENT.md#the-lock-on-main). No licence. No file that names reviewers by folder.
- **Next (1).** Import the lock for `main` and turn on GitHub's alerts for packages and keys, by the owner. CodeQL reads the code every night (`code-scan.yml`). (2) Choose a licence, or write "all rights reserved".

## Continuous integration and delivery

- **Why it applies.** Many small changes a day by many hands.
- **State: followed as far as staging.** Every change to the code passes five groups of checks, and every change to a document the quick ones. A green `main` becomes an image, is rehearsed, and moves staging's branch. Going back was practised on staging on 24 December.
- **Evidence.** `.github/workflows/`, `tests/release/rehearse.mjs`.
- **Gaps.** Production has never been released. At busy times the checks wait in a queue.
- **Next (1).** Practise going back on staging. (2) Skip the browser suites for a change to documents only.

## Secure development (SSDLC) and DevSecOps

- **Why it applies.** Security has to be in the daily work, because nobody comes at the end to add it.
- **State: partly.** Design rules, tests for abuse, checks for secrets and packages, an owner's yes for money and sign-in.
- **Gaps.** No threat model beyond [this table](../security/SECURITY-AND-PRIVACY.md#what-we-protect-against), no scan of our own code or of the images, no second person who reviews every change.
- **Next (2).** GitHub's code scanning, an image scan in the release, and a review by a second person or agent for money and sign-in.

## The Twelve-Factor App

- **Why it applies.** One image, many shops, more than one server.
- **State: followed.** One repository; exact dependencies; settings from the environment; services by address; build, release and run apart; no state in the process that matters; a port; quick start and stop; logs as lines; the same image rehearsed and released.
- **Gap.** `ASSET_ORIGIN` is fixed in the build, so staging and production have an image each. The limits of forms and searches count in each copy until `LIMITS_URL` is set.
- **Next (3).** Set `LIMITS_URL` before there are more than two copies.

## Infrastructure as code

- **Why it applies.** A server must be possible to make again.
- **State: partly.** Compose files, labels of the router, the Worker and its route are in the repository, and a program writes the result.
- **Gaps.** The server itself, Dokploy's project, DNS and the firewall's rules are made by hand from [the runbook](../runbooks/HOSTING.md).
- **Next (2).** Build a second server once by the runbook alone, and correct it. A tool such as Terraform for DNS pays off only with more hosts.

## ISO/IEC 25010, product quality

- **Why it applies.** A good list, so that no side of quality is forgotten.

| Quality | Where we are |
|---|---|
| Functional suitability | An order from start to end is tested. The missing parts are in [known issues](../plan/KNOWN-ISSUES.md) |
| Performance | Limits in every pull request; real visits not measured |
| Compatibility | Chrome and the iPhone's engine; Firefox is not tested |
| Interaction capability | WCAG above; two languages |
| Reliability | Two copies, going back, last known settings. Practised on staging in 13 seconds; not in production |
| Security | Above |
| Maintainability | Areas, types, tests, these documents |
| Flexibility | A new shop by settings. Not yet proven with a second real brand |
| Safety | Goods that may not travel are not sold abroad |

- **Next (2).** Firefox in the checks. A second real brand.

## ISO/IEC 27001, information security

- **Why it applies.** It is about how a company manages security, not about one program. So the owner's companies could follow it, and this repository would be one part.
- **State: not for this repository alone.** Useful pieces exist: who may do what, incident steps, copies, a list of data.
- **Next (3).** If a customer or a bank asks for it, begin with a list of risks for all systems together. Don't start here.

## ISO/IEC/IEEE 12207, software life cycle

- **Why it applies.** It names the steps from need to retirement.
- **State: used as a list of questions.** Needs, design, build, tests, release and operation have a home in [the index](../../PROJECT_KNOWLEDGE_INDEX.md). Retirement does not.
- **Next (3).** When a shop closes for the first time, write down how: redirects, orders, data.

## SOLID, DRY and KISS

- **Why they apply.** Many hands on the same code.
- **State: followed in spirit.** One module talks to Medusa. One place holds each rule. Few layers, few packages. Everything a design may replace has one list.
- **Gap.** Some lines are long and dense, which is hard for a newcomer. No tool looks at it.
- **Next (3).** A formatter, in a quiet week: it would touch every open pull request.

## Semantic Versioning

- **Why it might apply.** It helps people who depend on a published interface. Nobody does: this is an app, released by commit.
- **State: not for us yet.** `/healthz` names the exact commit.
- **Next (3).** Start with version 1.0.0 when another team depends on the shop record or on a package made from this code.

## Conventional Commits

- **Why it might apply.** Tools can write a changelog from it.
- **State: not used, on purpose.** Titles are plain sentences for people, and there is no changelog to make.
- **Next.** Nothing, unless versions begin.
