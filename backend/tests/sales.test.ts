import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { Database, Events } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import { orderChanged, Sales } from "../src/sales/index.js"
import { generatedBy } from "../src/insight/profit.js"
import { baseOf } from "../src/partners/earnings.js"
import { factsOf } from "../src/sales/medusa.js"
import { NOTICE_KEY, orderOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, events: Events, sales: Sales, db: Database
beforeAll(async () => { on = await startBackend(); events = on.app.get(Events); sales = on.app.get(Sales); db = on.app.get(Database) })
afterAll(() => on.stop())
const work = async () => { while (await events.runOne()); }

it("takes a signed notice, reads the order from Medusa and keeps the facts without the customer", async () => {
  const told: string[] = []
  events.on(orderChanged, "sales", "test-listener", async (_, { order }) => { told.push(order) })
  on.medusa.orders.set("order_1", orderOf("order_1"))
  expect((await on.notice("order.placed", "order_1")).status).toBe(204)
  await work()
  expect(await sales.order("order_1")).toEqual({ id: "order_1", business: null, store: null, number: 41, status: "pending", payment: "captured", channel: "sc_one", shop: "north", placedAt: "2026-12-20T10:00:00.000Z", currency: "GHS", cancelled: false,
    goods: 7500, delivery: 2050, tax: 1910, discount: 1000, total: 11460, paid: 11460, refunded: 0, referral: { code: "AMA12345", at: "2026-12-19T08:00:00.000Z" },
    campaign: { source: "facebook", medium: null, name: "paint week", at: "2026-12-20T09:00:00.000Z" } })
  expect(told).toEqual(["order_1"])
  const all = JSON.stringify((await db.pool.query("select * from sales.orders")).rows)
  expect(all).not.toContain("somebody@example.com"); expect(on.medusa.asked.join()).not.toMatch(/email|address|phone|customer/)
})

it("says which orders were made with an email, and keeps none", async () => {
  on.medusa.orders.set("order_2", orderOf("order_2", { email: null }))
  expect([...await sales.madeWith([{ order: "order_1", email: " Somebody@Example.com" }, { order: "order_2", email: "somebody@example.com" }])]).toEqual(["order_1"])
  await expect(sales.madeWith([{ order: "order_gone", email: "somebody@example.com" }])).rejects.toThrow("every order")
  expect(JSON.stringify((await db.pool.query("select * from sales.orders")).rows)).not.toContain("somebody@example.com")
  on.medusa.orders.delete("order_2")
})

it("adds up to what was sold when Medusa sends long fractions of tax", () => {
  const o = factsOf(orderOf("order_9", { item_total: 12.5, item_tax_total: 2.0833333333333335, shipping_total: 7.55, shipping_tax_total: 1.2583333333333333, total: 20.05 }))
  expect(o).toMatchObject({ goods: 1042, delivery: 629, tax: 334, total: 2005 }); expect(o.goods + o.delivery + o.tax).toBe(o.total)
  expect(() => factsOf(orderOf("order_9", { item_tax_total: undefined }))).toThrow()
})

it("keeps the total that was ordered when a part is paid back", () => {
  const paid = (back: number) => [{ captured_amount: 114.6, refunded_amount: back }]
  const half = factsOf(orderOf("order_9", { total: 57.3, credit_line_total: 57.3, payment_collections: paid(57.3) }))
  expect(half).toMatchObject({ total: 11460, paid: 11460, refunded: 5730 })
  // Half the money stayed, so half of it counts: for the reports and for a partner's share.
  expect(generatedBy(half)).toBe(4775); expect(baseOf(half)).toBe(3750)
  // A credit that nobody was paid makes the order cheaper.
  expect(factsOf(orderOf("order_9", { total: 57.3, credit_line_total: 57.3, payment_collections: paid(0) })).total).toBe(5730)
})

it("counts the same notice once, and takes the newest state in whatever order notices come", async () => {
  on.medusa.asked.length = 0
  await on.notice("payment.refunded", "order_1", { id: "same" }); await on.notice("payment.refunded", "order_1", { id: "same" })
  on.medusa.orders.set("order_1", orderOf("order_1", { status: "canceled", payment_collections: [{ captured_amount: 114.6, refunded_amount: 114.6 }] }))
  await work()
  expect(on.medusa.asked).toHaveLength(1)
  expect(await sales.order("order_1")).toMatchObject({ cancelled: true, paid: 11460, refunded: 11460 })
})

it("refuses a notice that isn't signed by our Medusa, is old, or is no notice", async () => {
  expect((await on.notice("order.placed", "order_2", { key: "x".repeat(40) })).status).toBe(401)
  expect((await on.notice("order.placed", "order_2", { at: Date.now() - 600_000 })).status).toBe(401)
  expect((await on.notice("order.placed", "not an id!")).status).toBe(400)
  process.env.MEDUSA_NOTICE_KEY = ""
  expect((await on.notice("order.placed", "order_2", { key: "x" })).status).toBe(404)
  process.env.MEDUSA_NOTICE_KEY = NOTICE_KEY
  expect(await events.runOne()).toBe(false)
})

it("reads the orders of each store in its own turn, whoever has many waiting", async () => {
  const registry = on.app.get(Registry, { strict: false }), owner = await registry.makeBusiness({ name: "Turns", country: "GH", by: "test" }), store = await registry.makeStore({ business: owner.id, key: "turns", name: "Turns", by: "test" })
  await registry.name(store.id, { system: "medusa", kind: "sales_channel", theirs: "sc_turns" }, "test")
  on.medusa.orders.set("order_kept", orderOf("order_kept", { sales_channel_id: "sc_turns" })); await on.notice("order.placed", "order_kept"); await work()
  for (const [order, channel] of [["order_a", "sc_turns"], ["order_b", "sc_of_nobody"], ["order_kept", undefined], ["order_unheard", undefined]] as const) await on.notice("order.placed", order, { channel })
  const { rows } = await db.pool.query("select said->>'order' id, turn from platform.jobs where done_at is null order by 1")
  // By the notice's channel, or else by what we keep of the order.
  expect(rows).toEqual([{ id: "order_a", turn: owner.id }, { id: "order_b", turn: "sc_of_nobody" }, { id: "order_kept", turn: owner.id }, { id: "order_unheard", turn: "" }])
  await work()
})

it("loses nothing while Medusa is away", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  on.medusa.orders.set("order_3", orderOf("order_3", { metadata: null })); on.medusa.away = true
  expect((await on.notice("order.placed", "order_3")).status).toBe(204)
  await work()
  expect(await sales.order("order_3")).toBeNull()
  on.medusa.away = false
  await db.pool.query("update platform.jobs set run_after = now() where done_at is null")
  await work()
  expect(await sales.order("order_3")).toMatchObject({ shop: null, referral: null, campaign: null })
  expect((await sales.ordersIn("sc_one", new Date("2026-12-20"), new Date("2026-12-21"))).map((o) => o.id)).toEqual(["order_1", "order_3"])
  expect(await sales.ordersIn("sc_two", new Date("2026-12-20"), new Date("2026-12-21"))).toEqual([])
})

it("says how it is, and that jobs wait", async () => {
  const answer = await fetch(`${on.address}/healthz`)
  expect(answer.status).toBe(200); expect(await answer.json()).toEqual({ ok: true, release: "development", jobs: { late: 0, lateFor: 0, oldestSeconds: 0, gaveUp: 0 } })
})
