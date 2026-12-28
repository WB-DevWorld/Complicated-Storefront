# New growth features get a NestJS service of their own; nothing that works is rewritten

**Replaced** the same day by [one NestJS home for our own business logic](nestjs-back-end.md): points 1, 3 and 4 stand, point 2 no longer holds for the processes inside the dashboard and the shop. It stays here for its reasons.

**Chosen** by the builders, 26 December 2026, within the freedom the owner gave that day. The owner may change it. The foundation is built and tested in [`backend/`](../../backend/README.md). It runs on no server, and no shop uses it.

**Context.** The owner wants marketing, affiliates, advertising, loyalty, content income and real profit figures on one platform for years to come. They asked whether today's back end can carry that, or whether it should move to a NestJS modular monolith now. [The assessment](../architecture/BACKEND-ASSESSMENT.md) holds what was found.

**Decision.**

1. **Yes to a NestJS modular monolith, for what is new.** One service, one database, clear areas inside. Its shape and rules: [the growth service](../architecture/BACK-END.md).
2. **No to moving the shop, Medusa, ERPNext, the PIM, the Bridge or the dashboard into it.** Next.js stays the shop. Medusa stays the back end for baskets, checkout, payment, orders and promotions. ERPNext stays the only place for books, stock, points and commission owed. (Since 28 December 2026 the back end works out and staff approve what a partner earned. ERPNext books and pays it: [referrals](../architecture/REFERRALS.md#what-a-partner-earns).)
3. **Areas are kept apart by the database, not by good intentions.** Each area has its own schema and its own database role, and a test holds the list of who may use whom.
4. **The launch doesn't wait for it.** It goes to a server after the first paid orders, with its first use: the profit report.

**Why not leave things as they are.** Three things the new features need have no home today:

| Needed | Today |
|---|---|
| Work that must happen later and survive a restart: ending a campaign, a payout list, trying again | The shop has timers in memory. The dashboard uses no job queue. Medusa has jobs, for commerce |
| A lasting record of money facts to count with | The shop has no database, on purpose. The dashboard asks Medusa again for each view, 2,000 orders at most |
| A door for people who are not staff: affiliates, advertisers, clicks | The dashboard is for staff and holds the shops' locked keys. Public traffic doesn't belong there |

**Looked at instead.**

| Choice | For it | Why not |
|---|---|---|
| Keep adding to the dashboard (Payload) | No new service. It has a database, roles and tests, and Payload brings a job queue we don't use yet | Public traffic beside staff's keys. All tables are in one schema and any file can read any of them. One queue for database steps, already 24 in three days. **The strongest other choice: if only the profit report is ever wanted, put it there** |
| Medusa's own modules | They are kept apart by design, with workflows, events and jobs | Another team's repository, shared with Matlao's shop. A fault or a release for a poll would touch checkout. Advertising and content aren't commerce |
| Matlao's NestJS service | Has advertising, a wallet, referrals, surveys and a revenue report already | Tied to Matlao's own accounts and posts. We copy its best parts instead ([the list](../architecture/BACK-END.md#what-we-copy-from-matlao)) |
| Everything into NestJS, Medusa and the dashboard too | One technology | Months of rebuilding carts, payments, tax, refunds, drafts and roles that work and are tested, on the way to a first sale. Nothing a customer would notice |
| Several small services | Each can grow alone | More to run, watch and repair, for a load nobody has yet |

**Why NestJS and not plain Node.** Matlao, AccessLobby, POII and Tool Tracker all run on NestJS 12, so people, habits and code can be shared. It brings modules, one place for errors, and a worker from the same code. **It does not bring boundaries by itself.** Matlao's service is NestJS with 20 modules, and 79 of its 127 written tables are written by more than one of its folders (counted 26 December 2026 at `c71f034`, by searching the code). That works for one product built fast. It is what the owner asked us to avoid here, so rule 3 is part of the decision.

**What follows.**

- Good: a new area is a folder, a schema and one line in a list. An area can later become a service of its own, because nobody reads its tables.
- Good: a fault in growth can't stop a sale. The shop never waits for this service.
- Bad: one more service, worker and database to host, copy and watch, on servers that share their memory.
- Bad: facts about orders exist twice. Medusa's count; ours can be read again at any time.
- Think again if, three months after the opening, nothing but the profit report uses it: then move that into the dashboard and take the service out. Or if two areas always change together: then they are one area.

**Evidence.** The code in `backend/` and its tests; [the assessment](../architecture/BACKEND-ASSESSMENT.md); Payload's and Medusa's documentation on job queues and module isolation, read 26 December 2026.
