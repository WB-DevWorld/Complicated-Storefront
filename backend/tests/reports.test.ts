// The addresses of the profit report and of spending: who gets in, what fits, and two shops kept apart.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { Reports } from "../src/insight/index.js"
import { Database, Events } from "../src/platform/index.js"
import { BACKEND_KEY, orderOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>
beforeAll(async () => {
  on = await startBackend()
  const north = { storefront: "north" }, paint = { campaign_source: "facebook", campaign_name: "paint_week", campaign_at: "2026-12-19T09:00:00.000Z" }
  for (const o of [orderOf("order_1", { metadata: { ...north, ...paint } }), orderOf("order_2", { metadata: null }), orderOf("order_3", { metadata: { storefront: "south" } }), orderOf("order_4", { sales_channel_id: "sc_south", metadata: { storefront: "south", ...paint } })]) { on.medusa.orders.set(o.id, o); await on.notice("order.placed", o.id) }
  const events = on.app.get(Events); while (await events.runOne());
})
afterAll(() => on.stop())
const call = async (what: string, body: object, key = BACKEND_KEY) => { const a = await fetch(`${on.address}/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const entry = (more: object = {}) => ({ id: randomUUID(), channel: "sc_one", source: "Facebook", medium: null, name: "Paint Week", firstDay: "2026-12-01", lastDay: "2026-12-31", currency: "GHS", amount: 31000, by: "7", ...more })
const december = { channel: "sc_one", shop: "north", from: "2026-12-01", before: "2027-01-01" }
const list = async (channel: string) => (await call("marketing/spending/list", { channel })).body

it("answers only the dashboard, and refuses what doesn't fit without repeating it", async () => {
  const good = { "insight/profit": december, "marketing/spending/write": entry({ channel: "sc_door" }), "marketing/spending/take-back": { channel: "sc_door", id: randomUUID(), by: "7" }, "marketing/spending/list": { channel: "sc_door" } }
  for (const [what, body] of Object.entries(good)) { expect((await call(what, body, "wrong")).status, what).toBe(401); expect((await call(what, { ...body, more: 1 })).status, what).toBe(400); expect((await fetch(`${on.address}/${what}`)).status, what).toBe(404) }
  for (const wrong of [{ name: "ama@example.test" }, { name: "0200000000" }, { amount: 1.5 }, { amount: -1 }, { firstDay: "2027-01-01" }, { id: "1" }, { channel: "" }]) {
    const a = await call("marketing/spending/write", entry({ channel: "sc_door", ...wrong })); expect(a.status, JSON.stringify(wrong)).toBe(400); expect(JSON.stringify(a.body)).not.toMatch(/ama@|0200000000/)
  }
  for (const wrong of [{ from: "2027-01-01" }, { from: "2025-01-01" }, { shop: "North!" }, { before: "soon" }]) expect((await call("insight/profit", { ...december, ...wrong })).status, JSON.stringify(wrong)).toBe(400)
  expect(await list("sc_door")).toEqual({ entries: [], more: false })
})

it("writes an entry down once, takes it back once, and keeps two shops apart", async () => {
  const e = entry({ channel: "sc_a" }), back = (more: object = {}) => call("marketing/spending/take-back", { channel: "sc_a", id: e.id, by: "8", ...more })
  for (let i = 0; i < 2; i++) expect((await call("marketing/spending/write", e)).status).toBe(204)
  const other = await call("marketing/spending/write", { ...e, amount: 1 }); expect(other.status).toBe(409); expect(other.body.error).toContain("something else")
  // Not even its number says that it is there.
  expect((await call("marketing/spending/write", { ...e, channel: "sc_b" })).status).toBe(409)
  expect(await list("sc_b")).toEqual({ entries: [], more: false })
  expect((await back({ channel: "sc_b" })).status).toBe(404); expect((await back({ id: randomUUID() })).body).toEqual((await back({ channel: "sc_b" })).body)
  expect(await list("sc_a")).toMatchObject({ more: false, entries: [{ id: e.id, source: "facebook", medium: null, name: "paint_week", firstDay: "2026-12-01", lastDay: "2026-12-31", currency: "GHS", amount: 31000, by: "7", takenBackBy: null, takenBackAt: null }] })
  const first = await back(); expect(first).toMatchObject({ status: 200, body: { id: e.id, takenBackBy: "8" } })
  expect(await back({ by: "9" })).toEqual(first); expect((await list("sc_a")).entries).toEqual([first.body])
})

it("reports one shop's own orders and spending, and claims no profit while an order may be missing", async () => {
  await call("marketing/spending/write", entry()); await call("marketing/spending/write", entry({ channel: "sc_south", amount: 777 }))
  const { body } = await call("insight/profit", december)
  // Its own order, and one that names no shop. Not the one in its channel that another shop made.
  expect(body).toMatchObject({ ordersUntil: null, complete: false, reports: [{ currency: "GHS", generated: 19100, attributed: 9550, spent: 31000, beforeMarketing: null, profit: null, orders: { counted: 2, perhapsTest: 2 }, missing: { goods: 2 } }] })
  expect((await call("insight/profit", { ...december, channel: "sc_south", shop: "south" })).body.reports).toMatchObject([{ generated: 9550, spent: 777 }])
  expect((await call("insight/profit", { ...december, channel: "sc_none" })).body.reports).toEqual([])
})

it("doesn't take spending alone for a loss until all orders are surely there", async () => {
  await call("marketing/spending/write", entry({ channel: "sc_quiet", amount: 500 }))
  const ask = async () => (await call("insight/profit", { ...december, channel: "sc_quiet" })).body, spy = vi.spyOn(on.app.get(Reports) as unknown as { ordersUntil: () => Promise<Date | null> }, "ordersUntil")
  expect((await ask()).reports).toMatchObject([{ spent: 500, profit: null, lines: [{ profit: null }] }])
  spy.mockResolvedValue(new Date("2026-12-31T23:59:59Z")); expect(await ask()).toMatchObject({ ordersUntil: "2026-12-31T23:59:59.000Z", complete: false, reports: [{ profit: null }] })
  spy.mockResolvedValue(new Date("2027-01-01T00:00:00Z")); expect(await ask()).toMatchObject({ complete: true, reports: [{ profit: -500, spent: 500 }] })
  // All orders known, and their costs not: still no profit.
  expect((await call("insight/profit", december)).body).toMatchObject({ complete: true, reports: [{ generated: 19100, profit: null, missing: { goods: 2 } }] })
  spy.mockRestore()
})

it("keeps on record who wrote an entry and who took it back", async () => {
  expect((await on.app.get(Database).pool.query("select written_by, taken_back_by from marketing.spending where channel = 'sc_a'")).rows).toEqual([{ written_by: "7", taken_back_by: "8" }])
})
