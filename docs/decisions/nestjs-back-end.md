# Our own business logic gets one home: a NestJS modular monolith

**Chosen** by the builders, 26 December 2026, after the owner asked to open the question again and to carry out a move that is justified. The owner may change it. It replaces [NestJS for growth features only](nestjs-for-growth.md), which was too narrow.

**Context.** The owner prefers one NestJS modular monolith for all custom back-end logic, wherever that makes sense, and wants it before much more is built. The first decision drew the line between old and new features. That is a line in time, not in the work. Looked at again:

- **The dashboard became a second back end.** It was chosen to edit shops. It now also keeps customers' questions and wishes, sends wishes to ERPNext, adds up totals and checks domains, partly in SQL past Payload.
- **One process runs over two programs.** A customer's question starts in the shop, is kept in the dashboard, is fetched by the shop every 15 seconds, and the answer is emailed from the shop.
- **Work for later is done in three ways:** timers in the shop, loops with a lock in the dashboard, jobs in `backend/`. Only the last keeps what failed.
- **It is cheapest now.** What should move is switched off or runs on staging. After the opening every move is a move of customers' data too.

**Decision.** The kind of work decides, not its age.

1. **Into `backend/`:** what keeps a business record, talks to another system on a schedule, sends messages, or must survive a restart.
2. **The shop** draws pages, takes forms, and leads through basket and checkout with Medusa. No new business process begins there.
3. **The dashboard** edits shops and texts, keeps staff and their rights, and shows every staff screen. For a process it checks the right and then asks the back end.
4. **Medusa, ERPNext, PIM, Bridge, AccessLobby and the list software stay** as they are.
5. **One piece at a time,** each behind a setting, with the old way in place until the new one is proven. [The steps](../architecture/BACK-END.md#the-way-there).
6. **The way to the first sale is not touched.** No step goes on a server while a "must" of [the opening](../plan/OPENING-DAY.md) waits for the same people, and order emails move last.

The walls between areas stay as decided before: a schema and a database role for each, and a test that holds who may use whom.

**Looked at instead.**

| Choice | For it | Why not |
|---|---|---|
| Keep the first decision: NestJS for new growth features only | Nothing to move now | The dashboard goes on growing into a second back end, and referral partners and totals would live in both |
| Everything in Payload, with its job queue | One program fewer | The processes don't use what Payload is good at: their screens are our own and their tables are closed to its API. All tables share one schema, beside the shops' locked keys |
| Everything into NestJS: Payload, Medusa and the Bridge too | The shortest list of technologies | Months of rebuilding an editor, payments, refunds, tax and stock that work. Matlao's shop uses the same Medusa, and the Bridge needs ERPNext's own transactions |
| One NestJS program with AccessLobby, Matlao, POII and Tool Tracker | All are NestJS already | Four products, one release: a fault in one stops all. Sign-in must stay apart |

**What follows.**

- Good: one way to run work later, one place for mail and for keys to other systems, one reader of Medusa's orders.
- Good: the dashboard gets smaller, and an area can still become a service of its own.
- Bad: a staff screen for a process now needs two programs to be up. The dashboard must say so plainly.
- Bad: while a piece moves, it exists twice. So one piece at a time, and the old code goes one release later.
- Think again if, after the first two moves, the dashboard is not simpler, or data has to be copied back and forth: then stop there.

**Evidence.** Counted at `179a9eb`: what moves is at most about 1,900 of the dashboard's 8,300 lines and 1,300 of the shop's 20,300. `dashboard/src/requests.ts`, `dashboard/src/want-lines.ts`, `src/lib/requests.ts`, `src/order-email/once.ts`; [the assessment](../architecture/BACKEND-ASSESSMENT.md).
