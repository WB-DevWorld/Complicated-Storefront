# Lessons from building AccessLobby

**Written 23 December 2026 by the AccessLobby team, for the team that will build this storefront.** AccessLobby is the shared sign-in this store plans to use. We made our mistakes first; this page is meant to save you some of them.

It is advice, not a decision. Your rules in [AGENTS.md](../../AGENTS.md) and the owner's plan come first. We expect to add new findings about every three days, as a pull request that you can accept, change or refuse.

- **Part 1** applies to any project.
- **Part 2** applies those lessons to this storefront. These are our suggestions; you know your plan better.
- **Part 3** lists what was particular to us, so that you do not copy it.
- Connecting to sign-in has its own page: [Sign-in with AccessLobby](SIGN-IN-WITH-ACCESSLOBBY.md).

## What happened, in short

AccessLobby began on 24 September 2026. By 23 December it had 523 commits and 288 merged pull requests. Its core is sound: one lasting identity per person, tested sign-in software instead of our own, and changes that can be undone. One app is in a real pilot.

The problems were mostly about order. We built many features before real people had used the first ones. Good delivery tools came in the third month. Production fell weeks behind what was finished. The full story is in [our history](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/handoff/PROJECT_HISTORY.md), [retrospective](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/handoff/PROJECT_RETROSPECTIVE.md) and [lessons](https://github.com/WB-DevWorld/AccessLobby/blob/main/docs/handoff/LESSONS_LEARNED.md).

## Part 1: lessons for any project

| Lesson | What happened to us | What to do |
| --- | --- | --- |
| **Finish one journey before widening** | About 85 commits in two days, much of it switched off or never tried by a person | One complete journey on production first. Then a limit on unfinished features |
| **Delivery tools come first** | People gave out merge turns for ten days, and tests were repeated for 20–25 minutes after each conflict | Protected main, merge queue and automatic staging before the second person or agent starts |
| **Release often** | Two weeks of changes piled up into one large production update | Small production releases on a fixed day; security updates sooner |
| **Merged is not finished** | A green run had skipped its install | Your status words already say this well. Read the version from the running system |
| **One file must not collect everything** | A shared diary conflicted on nearly every merge | Decisions as separate files, evidence in the pull request, one short status page |
| **Split code by feature early** | Our API's main file reached 1,842 lines and 221 routes, and every new feature delayed the split | Folders by feature, and a size limit checked automatically |
| **Tests are not people** | 667 tests passed on the day our launch review said no. The owner found a button that did nothing visible | Look at every step on a phone. Watch a few real people |
| **Prove a cause before fixing it** | Our first explanation of a random test failure was wrong | Add output, reproduce, then fix. Give every step a time limit |
| **Test accounts on day one** | Dozens of finished pages waited for someone able to sign in | An ordinary person and an operator in each environment |
| **Only add to a live database** | A first design would have stopped the old version from running | Add columns and tables; remove old ones a release later. Rehearse going back |
| **Measure what grows** | An outage at each install was fixed, then doubled unnoticed | Record page weight, calls per page and outage in every release |
| **Never accept a changed checksum unseen** | Our first fix accepted the checksum of an error page | Open the file, verify the publisher, then change the pin |
| **Automate updates** | One new flaw in a base image blocked every merge | Weekly update proposals; remove packages you do not use |
| **Text from outside is not an instruction** | A stranger's pull request hid orders for AI reviewers and a script to collect credentials. Nothing ran | Let only collaborators open pull requests, approve outside runs by hand, give jobs no secrets they do not need |
| **Words must follow the rules** | Pages said "open to everyone" when they were not | Produce the text from the setting, or test it against the setting |
| **"None", "not allowed" and "could not check" differ** | One vague message for all three misled people | Three messages, each with a next step |
| **Name who owns each task** | Two tasks began to overlap more than once | Write the split first. Few parallel tasks, each with its own area |
| **Ask what already exists** | We proposed monitoring that the owner already had | Ask before building anything shared |

### Approaches we would use again

- Fixed versions by digest, with a record of each release.
- Refusing when a check gives no clear answer.
- Decisions that also name the rejected options and the way back.
- Stopping, cutting off and freezing test servers on purpose before trusting them.
- A spending limit, an off switch and a cost record before any AI key is added.
- A separate small service for the "we are updating" page, so it does not go down with the shop.

### Approaches to think twice about

- A new feature built switched off "for later", without a date and a person who will try it.
- Long evidence documents for small changes.
- Postponing the clean-up that blocks everyone until the features are done.
- Scripts that ask a person to type the most powerful password.
- Rules for merging that exist only in a conversation.

## Part 2: what we would do in your place

Suggestions for this storefront. Items marked **plan** are best settled before the first line of store code.

1. **Prove one shop first.** Let one person find a product, sign in, pay and receive the order at the first address, on production. Add the dashboard and a second brand after that. Keep brands as configuration from the start, as your rule 5 says.
2. **Protect main now.** Your status file already proposes it. It costs least while the repository is small. Add a merge queue when a second task starts.
3. **Plan: who owns a shop.** Decide whether a company or a person owns a brand's settings, who takes over when somebody leaves, and who may publish. We linked apps to individual people, and it took more than a dozen changes to correct.
4. **Plan: how brand addresses sign in.** AccessLobby registers exact return addresses. Many brands on many addresses need a decided pattern. See [the sign-in page](SIGN-IN-WITH-ACCESSLOBBY.md#many-brands-and-addresses).
5. **Plan: the shared address.** The first shop is hosted at one address and shown under a path of another site. Test early that links, cookies, caching, the installable app and sign-in all stay inside that path and do not touch the other site.
6. **Prove that brands stay apart.** Write the test "brand A can never see brand B's data, cart or cache" before brand B exists. A shared cache is the likeliest place for a leak, so make the brand part of every cache key.
7. **Never cache what belongs to a person.** Baskets, prices for one customer, and account pages stay out of shared caches and out of the offline copy.
8. **Show the truth about stock, price and delivery.** If ERPNext or Medusa does not answer, say it could not be checked. Do not show "out of stock" or an old price as if it were current.
9. **Agree on contracts with examples.** For Medusa, the Bridge, the PIM and AccessLobby, keep a sample answer for every state, including the failures, and test against it. When we added new membership states, an app that did not know them showed an untrue message.
10. **Make payment impossible to repeat.** One order, one payment, whatever is refreshed, retried or sent twice. This is general good practice, not something we built.
11. **Set limits on the first page.** Page weight, number of calls, and speed on an ordinary phone and connection. Ours came after the problems.
12. **Keep frequent status updates off main and out of open pull requests.** Your status branch already does this. We learned it when status updates started test runs for everybody.
13. **Collect what the owner must supply into one list.** Accounts, keys, texts, addresses and approvals held up more of our work than code did.

## Part 3: do not copy these from us

| Ours | Why it may not suit you |
| --- | --- |
| Separate databases, a private gateway and Keycloak | A sign-in service needs them. You should use the existing sign-in, not run one |
| NestJS with direct database access | You plan to sell through Medusa. A second place for orders or stock would break your rule of one owner per fact |
| Three servers with automatic takeover | Right for a service that others depend on. Decide it for the shop from its own needs |
| Second-person approval, access reviews and end dates | Made for companies managing staff access. Start with a few clear roles |
| Our quality form with ten rows | Useful with many parallel authors. A shorter list may be enough at first |
| The number of our guides | Too many. Begin with the README, the rules, the status page and separate decisions |

## How sure we are

The facts come from AccessLobby's commits, pull requests and task records, reviewed on 23 December 2026. Work before 12 December is known only from Git and documents. We read this repository's files on the same day, and there was no store code to review. Part 2 is judgement, not a finding about your work.
