// Two shops of two businesses in every area: whose rows are whose, and that work for one reaches none of the other.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { AREAS, type Area, roleOf } from "../src/platform/database.js"
import type { Tx, Whom } from "../src/platform/index.js"
import { Sales } from "../src/sales/index.js"
import { orderOf } from "./start.js"
import { BY_SELLER, twoShops } from "./two-shops.js"

type Two = Awaited<ReturnType<typeof twoShops>>
let on: Two["on"], db: Two["db"], registry: Two["registry"], whom: Two["whom"], ask: Two["ask"], work: Two["work"], day: string
const by = "test"
beforeAll(async () => { ({ on, db, registry, whom, ask, work, day } = await twoShops()) })
afterAll(() => on.stop())

const walled = async () => (await db.pool.query<{ area: Area; name: string }>("select n.nspname area, c.relname name from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and c.relrowsecurity and n.nspname = any($1) and n.nspname <> 'registry' order by 1, 2", [AREAS.filter((a) => !OTHERWISE.includes(a) && !BY_SELLER.has(a))])).rows
/** Rows of a seller in somebody else's store, or that can't be changed at all. tests/ledger.test.ts, parts.test.ts, delivery.test.ts and engine.test.ts attack them, and for plans and opening the test below. */
const OTHERWISE = ["ledger", "parts", "delivery", "engine", "plans", "opening"]
const idsIn = (area: Area, name: string) => (tx: Tx) => tx.query<{ business: string; store: string; n: number }>(`select business, store, count(*)::int n from ${area}.${name} group by 1, 2`)

it("carries a store to its business with every row in every area, and shows each business only its own", async () => {
  const tables = await walled(); expect(tables.length).toBeGreaterThan(9)
  for (const { area, name } of tables) {
    const all = await db.as(area, idsIn(area, name)), pairs = all.map((r) => `${r.business} ${r.store}`).sort()
    expect(pairs, `${area}.${name}: add rows for both shops in two-shops.ts`).toEqual([whom.north, whom.south].map((w) => `${w.business} ${w.store}`).sort())
    for (const w of Object.values(whom)) {
      for (const reach of [w, { business: w.business }]) expect((await db.within(reach, area, idsIn(area, name))).map((r) => r.store), `${area}.${name}`).toEqual([w.store])
      expect((await db.within({ business: w.business, store: w === whom.north ? whom.south.store : whom.north.store }, area, idsIn(area, name))), `${area}.${name}`).toEqual([])
    }
  }
})

it("changes, deletes and plants nothing in another business's rows, even without a where", async () => {
  for (const { area, name } of await walled()) {
    const south = () => db.within(whom.south, area, (tx) => tx.query<{ row: string }>(`select t::text as row from ${area}.${name} t order by 1`)), before = await south()
    // What decides whose the row is: its shop, or its sales channel.
    const [mark] = (await db.pool.query("select split_part(encode(tgargs, 'escape'), '\\', 1) first from pg_trigger where tgrelid = $1::regclass and tgname = 'whose'", [`${area}.${name}`])).rows as { first: string }[], first = mark?.first ?? "store"
    const [may] = (await db.pool.query("select has_table_privilege($1, $2, 'update') or has_any_column_privilege($1, $2, 'update') or has_table_privilege($1, $2, 'delete') change, has_table_privilege($1, $2, 'delete') remove", [roleOf(area), `${area}.${name}`])).rows as [{ change: boolean; remove: boolean }]
    if (!may.change) {
      // Rows of this table are only added, so planting is a new row for the other shop.
      const { rows } = await db.pool.query<{ c: string }>("select quote_ident(attname) c from pg_attribute where attrelid = $1::regclass and attnum > 0 and not attisdropped and attidentity = '' and attgenerated = '' and attname not in ('business', 'store')", [`${area}.${name}`]), list = rows.map((r) => r.c)
      // Without a shop or a channel the row says its store itself.
      const own = mark ? [] : ["store", "business"], theirs = mark ? [first === "shop" ? "south" : "sc_south"] : [whom.south.store, whom.south.business]
      await expect(db.within(whom.north, area, (tx) => tx.query(`insert into ${area}.${name} (${[...list, ...own].join(", ")}) select ${[...list.map((c) => (c === first ? "$1" : c)), ...own.map((_, i) => `$${i + 1}`)].join(", ")} from ${area}.${name}`, theirs)), `${area}.${name}`).rejects.toThrow(/row-level security/)
      for (const sql of [`update ${area}.${name} set ${first} = ${first}`, `delete from ${area}.${name}`]) await expect(db.within(whom.north, area, (tx) => tx.query(sql)), sql).rejects.toThrow(/permission denied/)
      expect(await south(), `${area}.${name}`).toEqual(before)
      continue
    }
    await db.within(whom.north, area, (tx) => tx.query(`update ${area}.${name} set ${first} = ${first}`))
    // Handing one's own row to the other shop is planting.
    await expect(db.within(whom.north, area, (tx) => tx.query(`update ${area}.${name} set ${first} = $1`, [first === "shop" ? "south" : first === "store" ? whom.south.store : "sc_south"])), `${area}.${name}`).rejects.toThrow(/row-level security/)
    if (!may.remove) await expect(db.within(whom.north, area, (tx) => tx.query(`delete from ${area}.${name}`)), `${area}.${name}`).rejects.toThrow(/permission denied/)
    // Taken back each time. Where another table still points to the rows (23503), Postgres refuses the whole delete by itself.
    else await db.within(whom.north, area, async (tx) => {
      const gone = await tx.query<{ store: string }>(`delete from ${area}.${name} returning store`)
      expect([...new Set(gone.map((r) => r.store))], `${area}.${name}`).toEqual([whom.north.store]); throw new Error("undo")
    }).catch((e: Error & { code?: string }) => { if (e.message !== "undo" && e.code !== "23503") throw e })
    expect(await south(), `${area}.${name}`).toEqual(before)
  }
})

/** Their rows name the business themselves, because it is known before there is a shop in the dashboard. */
it("keeps the accounts, plans and openings of a business from every other one", async () => {
  const { rows: tables } = await db.pool.query<{ area: Area; name: string }>("select n.nspname area, c.relname name from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and c.relrowsecurity and n.nspname in ('receiving', 'plans', 'opening')"); expect(tables).toHaveLength(8)
  for (const { area, name } of tables) {
    const at = `${area}.${name}`, all = async (reach: Whom) => (await db.within(reach, area, (tx) => tx.query<{ row: string; business: string }>(`select business, t::text as row from ${at} t order by 2`))), south = () => all({ business: whom.south.business }), before = await south()
    expect(before.length, `${at}: add rows for both shops in two-shops.ts`).toBeGreaterThan(0); expect((await all({ business: whom.north.business })).map((r) => r.business), at).toEqual(before.map(() => whom.north.business))
    // Where the area itself may never change a line, Postgres says so before it looks at the wall.
    const north = (sql: string, ...values: string[]) => db.within({ business: whom.north.business }, area, (tx) => tx.query(`${sql} returning business`, values)).then((r) => r.length, (e: Error) => e.message)
    expect(await north(`update ${at} set business = $1`, whom.south.business), at).toMatch(/row-level security|permission denied/)
    for (const sql of [`update ${at} set business = business`, `delete from ${at}`]) expect(await north(sql), `${at} ${sql}`).toSatisfy((x) => x === before.length || /permission denied/.test(String(x)))
    expect(await south(), at).toEqual(before)
  }
})

it("believes the sales channel and not the shop's name on the order, which a customer's browser could write", async () => {
  const sales = on.app.get(Sales)
  expect(await sales.order("south")).toMatchObject({ shop: "north", ...whom.south }); expect(await sales.order("north")).toMatchObject(whom.north)
  // Two shops of one business in one channel: there the name decides.
  const second = await registry.makeStore({ business: whom.north.business, key: "north-two", name: "Two", by })
  on.medusa.orders.set("two", orderOf("two", { sales_channel_id: "sc_north", metadata: { storefront: "north-two" } })); await on.notice("order.placed", "two"); await work()
  expect(await sales.order("two")).toMatchObject({ store: second.id, business: whom.north.business })
})

it("never takes a store from a business", async () => {
  await expect(registry.giveStore(whom.south.store, whom.north.business, by)).rejects.toMatchObject({ status: 409 })
  expect((await registry.giveStore(whom.south.store, whom.south.business, by)).business).toBe(whom.south.business)
})

it("makes one store when a new shop is named by many at once", async () => {
  await Promise.all(Array.from({ length: 6 }, () => ask("measuring/add", { batch: randomUUID(), totals: [{ shop: "brand-new", day, country: null, steps: { visit: 1 }, sources: {}, emptyFor: {} }] })))
  const store = (await registry.storeByKey("brand-new"))!
  expect(await registry.placesIn(store.id)).toMatchObject([{ own: true, status: "active", sells: false }]); expect(await registry.business(store.business)).toMatchObject({ name: "The platform" })
})
