# The back end

The one home of our own business logic: a NestJS modular monolith with its own Postgres. **Built and tested, on no server. The dashboard can use it for day totals, for what customers ask, for referral partners and for the report on sales and profit. It can read orders from Medusa and email staff's answers, and the order emails that a shop hands over, itself. All of it is switched off.** What it is for, its areas and its rules: [the back end](../docs/architecture/BACK-END.md).

## Start it

Needs Node 22.22 or newer and a Postgres 16. Copy `.env.example` to `.env` first.

```bash
pnpm install --ignore-workspace
pnpm build
node --env-file=.env dist/migrate.js   # tables and roles; safe to run again
node --env-file=.env dist/main.js      # answers requests, port 3300
node --env-file=.env dist/worker.js    # does the work that can wait. Not needed with WORKER=inside
```

The login in `DATABASE_URL` must own the database and may create roles (`createrole`). Give it a Postgres of its own: roles belong to the whole server, and a second one there needs its login to be given the roles by hand.

## Test it

```bash
TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5432/postgres pnpm test
```

That login makes and drops databases, so never point it at a server that holds anything. Types: `pnpm typecheck`.

## Add an area

1. Its name in `AREAS` in `src/platform/database.ts`.
2. A folder in `src/` with a module and an `index.ts`. Others may use only what `index.ts` gives out.
3. A folder in `migrations/` with `0001_….sql`. All its tables are in the schema of the same name. Never change a file that has run. Rows of a business get [its columns and the wall](../docs/architecture/BACK-END.md#a-table-with-a-businesss-rows).
4. One line in `src/app.module.ts`, and one in `MAY_USE` in `tests/areas.test.ts` with the areas it uses.
5. Rows of two shops for its tables in `tests/two-shops.ts`, and a line for each of its addresses in `tests/addresses.test.ts`. Both tests fail until they are there.

```ts
// All or nothing, only this area's tables, and of them only what this business may reach.
await this.db.within({ business }, "partners", async (tx) => {
  await tx.query("insert into partners.claims (id, order_id) values ($1, $2)", [id, order])
  await this.events.say(tx, claimMade, { claim: id })
})

// Another area's event, in onModuleInit. The name stays for ever: waiting jobs carry it.
this.events.on(orderChanged, "partners", "check-claims", (tx, { order }) => this.check(tx, order))

// A job that asks another system: nothing is locked meanwhile. It may be asked twice, so give it a key. The last word is the lane.
this.events.onAsking(orderSeen, "sales", "read-order", { ask: ({ order }, signal) => this.medusa.order(order, signal), keep: (tx, _, found) => this.store.save(tx, found) }, "payment")
```

The jobs of one business never hold up another's: [lanes and turns](../docs/architecture/BACK-END.md#jobs-and-whose-turn-it-is).

What the dashboard asks for is a controller with `@UseGuards(FromDashboard)`, and each body goes through `new Shape(…)`, which answers 400 to anything that doesn't fit. `measuring` is the example. When staff change something, write a line with `historyOf(area)` in the same transaction: the dashboard keeps the history and fetches it (`dashboard/src/part.ts`). `partners` is the example.

Write `@Inject(Name)` in every constructor: the tests run the source as it is, without the type information that NestJS would otherwise guess from.
