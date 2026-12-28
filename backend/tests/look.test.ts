import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { Database, Events, Rounds } from "../src/platform/index.js"
import { orderChanged, Sales } from "../src/sales/index.js"
import { orderOf, paymentOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, events: Events, sales: Sales, db: Database, rounds: Rounds
const told: string[] = [], ROUND = "sales.look", MINUTE = 60_000
beforeAll(async () => {
  on = await startBackend(); events = on.app.get(Events); sales = on.app.get(Sales); db = on.app.get(Database); rounds = on.app.get(Rounds)
  events.on(orderChanged, "sales", "test-listener", async (_, { order }) => { told.push(order) })
})
afterAll(() => on.stop())
beforeEach(async () => {
  process.env.MEDUSA_SECONDS = "300"; told.length = 0
  Object.assign(on.medusa, { away: false, before: () => {} }); on.medusa.orders.clear(); on.medusa.payments.clear(); on.medusa.asked.length = 0
  await db.pool.query("truncate sales.orders, sales.look, platform.jobs, platform.rounds")
})

const again = () => db.pool.query("delete from platform.rounds")
/** One round of the worker, and who was told of a changed order after it. */
const look = async (by = rounds) => { await again(); on.medusa.asked.length = 0; told.length = 0; await by.due(); while (await events.runOne()); return told.toSorted() }
const count = async () => (await db.pool.query("select count(*)::int n from sales.orders")).rows[0].n
const at = (time: number) => new Date(time).toISOString(), ago = (minutes: number) => at(Date.now() - minutes * MINUTE)
/** So many orders of earlier days, each changed a second after the one before. */
const earlier = (n: number, start = Date.parse("2026-11-01")) => { for (let i = 1; i <= n; i++) { const id = `old_${String(i).padStart(4, "0")}`; on.medusa.orders.set(id, orderOf(id, { created_at: at(start + i * 1000), updated_at: at(start + i * 1000) })) } }
const change = (id: string, more: object) => on.medusa.orders.set(id, { ...on.medusa.orders.get(id)!, ...more })
const pages = () => on.medusa.asked.map((u) => new URL(u, "http://medusa")).filter((u) => u.searchParams.has("updated_at[$gte]") && u.pathname.endsWith("orders"))

it("stays off until the address, the key and the seconds are all there", async () => {
  earlier(1)
  for (const seconds of ["", "0", "often"]) { process.env.MEDUSA_SECONDS = seconds; await look(); expect(on.medusa.asked).toEqual([]) }
  process.env.MEDUSA_SECONDS = "300"; const key = process.env.MEDUSA_ADMIN_KEY; process.env.MEDUSA_ADMIN_KEY = ""
  await look(); expect(on.medusa.asked).toEqual([]); process.env.MEDUSA_ADMIN_KEY = key
  expect([await sales.completeUntil(), await sales.lastRead()]).toEqual([null, null])
})

it("reads all earlier orders the first time, page by page, and asks for nothing about the customer", async () => {
  earlier(250)
  const began = Date.now()
  expect(await look()).toHaveLength(250); expect(await count()).toBe(250); expect(pages()).toHaveLength(3)
  expect(await sales.order("old_0007")).toMatchObject({ goods: 7500, tax: 1910, paid: 11460, shop: "north", campaign: { source: "facebook" } })
  const until = (await sales.completeUntil())!.getTime(), read = (await sales.lastRead())!.getTime()
  // Earlier than the look by the overlap: what Medusa was still writing then comes with the next one.
  expect(until).toBeGreaterThan(began - 6 * MINUTE); expect(until).toBeLessThan(began - 4 * MINUTE); expect(read).toBeGreaterThan(began - 1000)
  // Exactly these, so that a new one is a decision.
  const asked = new Set(on.medusa.asked.flatMap((u) => new URL(u, "http://medusa").searchParams.get("fields")!.split(",")))
  expect([...asked].sort()).toEqual(["created_at", "credit_line_total", "currency_code", "discount_total", "display_id", "id", "item_tax_total", "item_total", "metadata", "payment_collection.order.id", "payment_collections.captured_amount", "payment_collections.refunded_amount", "sales_channel_id", "shipping_tax_total", "shipping_total", "status", "total", "updated_at"])
  expect(JSON.stringify((await db.pool.query("select * from sales.orders limit 5")).rows)).not.toContain("somebody@example.com")
})

it("then reads only what changed, and says nothing of an order that is the same", async () => {
  earlier(150); await look()
  expect(await look()).toEqual([]); expect(on.medusa.asked).toHaveLength(2) // one look at orders, one at payments
  change("old_0003", { status: "canceled", updated_at: ago(0) }); change("old_0004", { updated_at: ago(0) }) // the second for a parcel, which we don't keep
  on.medusa.orders.set("new_1", orderOf("new_1", { created_at: ago(0), updated_at: ago(0) }))
  expect(await look()).toEqual(["new_1", "old_0003"]); expect(on.medusa.asked).toHaveLength(2)
  expect(await sales.order("old_0003")).toMatchObject({ cancelled: true })
})

it("sees money that came or went back, though the order's own time stays as it was", async () => {
  earlier(30); for (const id of on.medusa.orders.keys()) change(id, { payment_collections: [{ captured_amount: 0, refunded_amount: 0 }] })
  await look(); expect(await sales.order("old_0001")).toMatchObject({ paid: 0 })
  for (const id of on.medusa.orders.keys()) { change(id, { payment_collections: [{ captured_amount: 114.6, refunded_amount: 0 }] }); on.medusa.payments.set(`pay_${id}`, paymentOf(`pay_${id}`, id, ago(0))) }
  on.medusa.payments.set("pay_basket", paymentOf("pay_basket", null, ago(0)))
  expect(await look()).toHaveLength(30); expect(await sales.order("old_0001")).toMatchObject({ paid: 11460 })
  change("old_0002", { payment_collections: [{ captured_amount: 114.6, refunded_amount: 20 }] }); on.medusa.payments.set("pay_old_0002", paymentOf("pay_old_0002", "old_0002", ago(0)))
  expect(await look()).toEqual(["old_0002"]); expect(await sales.order("old_0002")).toMatchObject({ refunded: 2000 })
})

it("reads an order again while its money isn't settled, because a refund that was owed moves no time at all", async () => {
  earlier(1); on.medusa.orders.set("open", orderOf("open", { created_at: ago(2000), updated_at: ago(2000) })); await look()
  change("open", { total: 64.6, item_total: 40, item_tax_total: 6.67, updated_at: ago(0) }); await look(); await db.pool.query("update sales.look set orders_until = now(), payments_until = now()")
  change("open", { updated_at: ago(10), payment_collections: [{ captured_amount: 114.6, refunded_amount: 50 }] })
  expect(await look()).toEqual(["open"]); expect(await sales.order("open")).toMatchObject({ total: 6460, paid: 11460, refunded: 5000 })
  await db.pool.query("update sales.look set orders_until = now(), payments_until = now()")
  await look(); expect(on.medusa.asked).toHaveLength(2) // settled, so no longer asked for
})

it("goes on where it stopped after a failure, and doesn't call itself complete before the end", async () => {
  const wrong = vi.spyOn(console, "error").mockImplementation(() => {})
  earlier(250); let pagesLeft = 2
  on.medusa.before = () => { on.medusa.away = pagesLeft-- <= 0 }
  expect(await look()).toHaveLength(199) // the second page begins with the last order of the first
  expect(wrong.mock.calls.join()).toContain('"round_failed"'); expect(await sales.completeUntil()).toBeNull()
  // An order that was read, and paid while nobody could look.
  change("old_0001", { payment_collections: [{ captured_amount: 114.6, refunded_amount: 114.6 }] }); on.medusa.payments.set("pay_1", paymentOf("pay_1", "old_0001", ago(0)))
  Object.assign(on.medusa, { away: false, before: () => {} })
  expect(await look()).toHaveLength(52); expect(await count()).toBe(250); expect(pages()).toHaveLength(1); expect(await sales.completeUntil()).not.toBeNull()

  // Later the same: what is complete stays where it was until a whole look has succeeded.
  const until = await sales.completeUntil()
  on.medusa.before = (url) => { on.medusa.away = url.pathname.endsWith("payments") }
  await look(); expect(await sales.completeUntil()).toEqual(until)
  Object.assign(on.medusa, { away: false, before: () => {} })
  await look(); expect((await sales.completeUntil())!.getTime()).toBeGreaterThan(until!.getTime())
  wrong.mockRestore()
})

it("misses nothing when orders change while it reads", async () => {
  earlier(250); let once = true
  // Orders of the first page move to the end of the list, so everything behind them moves up.
  on.medusa.before = (url) => { if (once && Date.parse(url.searchParams.get("updated_at[$gte]")!) > 0) { once = false; for (let i = 1; i <= 20; i++) change(`old_${String(i).padStart(4, "0")}`, { status: "canceled", updated_at: ago(0) }) } }
  await look(); expect(await count()).toBe(250); expect((await db.pool.query("select 1 from sales.orders where cancelled")).rowCount).toBe(20)
})

it("gets past more orders than a page that changed in the same moment", async () => {
  earlier(120); for (const id of [...on.medusa.orders.keys()].slice(5)) change(id, { updated_at: "2026-11-02T00:00:00.000Z" })
  await look(); expect(await count()).toBe(120); expect(await sales.completeUntil()).not.toBeNull()
  expect(pages().map((u) => u.searchParams.get("limit"))).toEqual(["100", "100", "200"])
})

it("overlaps the last look, for a change that Medusa finished writing late", async () => {
  earlier(1); await look()
  on.medusa.orders.set("late", orderOf("late", { updated_at: ago(3) }))
  expect(await look()).toEqual(["late"])
})

it("is done once when several workers are there, and two at the same time do no harm", async () => {
  earlier(150)
  const { run } = (rounds as unknown as { all: { name: string; run: () => Promise<void> }[] }).all.find((r) => r.name === ROUND)!
  const worker = (name = ROUND) => { const r = new Rounds(db); r.every(name, () => 300, run); return r }
  await Promise.all([worker().due(), worker().due(), worker().due()])
  expect(pages()).toHaveLength(2); expect(await count()).toBe(150)
  // A worker that lost its lock goes on beside the next one.
  await db.pool.query("truncate sales.orders, sales.look, platform.jobs"); await again()
  await Promise.all([worker().due(), worker("another name").due()]); told.length = 0; while (await events.runOne());
  expect(told).toHaveLength(150); expect(new Set(told).size).toBe(150); expect(await sales.completeUntil()).not.toBeNull()
})

it("works beside a notice, which is then only quicker, and an older answer never replaces a newer one", async () => {
  earlier(1); await look()
  on.medusa.orders.set("quick", orderOf("quick", { updated_at: ago(0) })); told.length = 0
  await on.notice("order.placed", "quick"); while (await events.runOne()); expect(told).toEqual(["quick"])
  expect(await look()).toEqual([])
  await db.pool.query("update sales.orders set read_at = now() + interval '1 hour' where id = 'quick'"); change("quick", { status: "canceled" })
  expect(await look()).toEqual([]); expect(await sales.order("quick")).toMatchObject({ cancelled: false })
})

it("passes over an order of no sales channel, and stops at one it can't understand", async () => {
  const wrong = vi.spyOn(console, "error").mockImplementation(() => {})
  earlier(3); change("old_0001", { sales_channel_id: null })
  expect(await look()).toEqual(["old_0002", "old_0003"]); expect(await sales.completeUntil()).not.toBeNull()
  const until = await sales.completeUntil()
  on.medusa.orders.set("odd", orderOf("odd", { item_total: undefined, updated_at: ago(0) }))
  await look(); expect(await sales.completeUntil()).toEqual(until); expect(wrong.mock.calls.join()).toContain('{"event":"order_not_understood","order":"odd"}'); expect(wrong.mock.calls.join()).not.toContain("example.com")
  wrong.mockRestore()
})
