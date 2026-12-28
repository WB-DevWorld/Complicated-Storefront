// What each sales channel has in stock: read regularly from a pretend Medusa, whole or not at all.
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { Database, Events, Rounds } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import { Stock } from "../src/stock/index.js"
import { productOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, stock: Stock, db: Database, rounds: Rounds
beforeAll(async () => { on = await startBackend(); stock = on.app.get(Stock); db = on.app.get(Database); rounds = on.app.get(Rounds) })
afterAll(() => on.stop())
beforeEach(async () => {
  process.env.STOCK_SECONDS = "3600"
  Object.assign(on.medusa, { away: false, before: () => {}, places: [{ id: "sloc_one", sales_channels: [{ id: "sc_one" }] }, { id: "sloc_two", sales_channels: [{ id: "sc_one" }, { id: "sc_two" }] }, { id: "sloc_far", sales_channels: [{ id: "sc_two" }] }] }); on.medusa.products.clear(); on.medusa.asked.length = 0
  await db.pool.query("truncate stock.channels cascade; truncate platform.rounds")
})
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
const put = (...list: ReturnType<typeof productOf>[]) => { for (const p of list) on.medusa.products.set(p.id, p) }
/** One round of the worker, with every channel due. */
const look = async (due = true) => { await db.pool.query("delete from platform.rounds"); if (due) await db.pool.query("update stock.channels set due_at = now()"); on.medusa.asked.length = 0; await rounds.due("stock.look") }
const of = (channel = "sc_one") => stock.of(channel, day(6), day(-1))
const have = async () => Object.fromEntries((await of()).kinds.map((k) => [k.variant || k.product, k.available]))

it("reads nothing until it is switched on and somebody has asked about a channel", async () => {
  put(productOf("prod_a")); await look(); expect(on.medusa.asked).toEqual([])
  expect(await of()).toEqual({ readAt: null, daysRead: 0, kinds: [] })
  for (const seconds of ["", "0", "often", "-5"]) { process.env.STOCK_SECONDS = seconds; await look(); expect(on.medusa.asked, seconds).toEqual([]) }
  process.env.STOCK_SECONDS = "3600"; await look()
  const { readAt, daysRead, kinds } = await of(); expect(Date.now() - readAt!.getTime()).toBeLessThan(10_000); expect(daysRead).toBe(1)
  expect(kinds).toEqual([expect.objectContaining({ product: "prod_a", variant: "prod_a_one", title: "Goods prod_a", handle: "prod-a", on_sale: true, counted: true, placed: true, available: 10, seen_in_stock: true, out_days: 0, first_day: day(0) })])
  // Not due again, and once nobody has asked for three months it is left alone.
  await look(false); expect(on.medusa.asked).toEqual([])
  await db.pool.query("update stock.channels set asked_at = now() - interval '91 days'"); await look(); expect(on.medusa.asked).toEqual([])
  await of(); await look(); expect(on.medusa.asked).not.toEqual([])
  for (const u of on.medusa.asked) expect(u).not.toMatch(/customer|email|order(s|_id)/)
})

it("works out what a customer can have as Medusa does", async () => {
  put(productOf("prod_a", [
    { id: "v_places", parts: [{ at: { sloc_one: [5, 2], sloc_two: [4, 0], sloc_far: [100, 0] } }] }, { id: "v_box", parts: [{ needs: 50, at: { sloc_one: [120, 0] } }] }, { id: "v_set", parts: [{ at: { sloc_one: [9, 0] } }, { needs: 2, at: { sloc_one: [7, 0] } }] },
    { id: "v_promised", parts: [{ at: { sloc_one: [3, 5] } }] }, { id: "v_elsewhere", parts: [{ at: { sloc_far: [8, 0] } }] }, { id: "v_no_part", parts: [] }, { id: "v_free", counted: false }, { id: "v_later", backorder: true, parts: [{}] }]), productOf("prod_bare", []))
  await of(); await look()
  expect(await have()).toEqual({ v_places: 7, v_box: 2, v_set: 3, v_promised: 0, v_elsewhere: 0, v_no_part: 0, v_free: null, v_later: 0, prod_bare: null })
  const { kinds } = await of(), named = (ok: (k: (typeof kinds)[number]) => boolean) => kinds.filter(ok).map((k) => k.variant).sort()
  expect(named((k) => !k.placed && k.variant !== "")).toEqual(["v_elsewhere", "v_free", "v_later", "v_no_part"]); expect(named((k) => k.seen_in_stock)).toEqual(["v_box", "v_free", "v_later", "v_places", "v_set"])
})

it("changes nothing when a look stops halfway, tries again soon, and lets go of what is really gone", async () => {
  const wrong = vi.spyOn(console, "error").mockImplementation(() => {})
  for (let i = 0; i < 120; i++) put(productOf(`prod_${String(i).padStart(3, "0")}`))
  await of(); await look(); expect((await of()).kinds).toHaveLength(120); const { readAt } = await of()
  on.medusa.products.delete("prod_000"); let pages = 0
  on.medusa.before = (url) => { on.medusa.away = url.pathname.endsWith("products") && ++pages > 1 }
  await look(); expect((await of()).kinds).toHaveLength(120); expect((await of()).readAt).toEqual(readAt); expect(wrong.mock.calls.join()).toContain('"stock_not_read"')
  expect((await db.pool.query("select 1 from stock.channels where due_at between now() and now() + interval '6 minutes'")).rowCount).toBe(1)
  // One deleted between two pages moves the others up. Nobody's product is passed over: that look counts for nothing.
  Object.assign(on.medusa, { away: false }); pages = 0; on.medusa.before = (url) => { if (url.pathname.endsWith("products") && ++pages === 2) on.medusa.products.delete("prod_001") }
  await look(); expect((await of()).readAt).toEqual(readAt)
  on.medusa.before = () => {}; await look(); expect((await of()).kinds).toHaveLength(118); expect((await of()).readAt!.getTime()).toBeGreaterThan(readAt!.getTime())
  put({ ...productOf("prod_odd"), title: null as never }); await look(); expect((await of()).kinds).toHaveLength(118); expect(wrong.mock.calls.join()).toContain('{"event":"product_not_understood","product":"prod_odd"}')
  wrong.mockRestore()
})

it("keeps two channels apart, and a fault with one holds up no other", async () => {
  const wrong = vi.spyOn(console, "error").mockImplementation(() => {})
  put(productOf("prod_a"), { ...productOf("prod_b"), sales_channels: [{ id: "sc_two" }] }, { ...productOf("prod_c"), sales_channels: [{ id: "sc_two" }, { id: "sc_one" }] })
  await of(); await of("sc_two"); on.medusa.before = (url) => { on.medusa.away = url.searchParams.get("sales_channel_id[]") === "sc_one" }
  await look(); expect((await of()).readAt).toBeNull(); expect((await of("sc_two")).kinds.map((k) => k.product)).toEqual(["prod_b", "prod_c"])
  on.medusa.before = () => {}; on.medusa.away = false; await look(); expect((await of()).kinds.map((k) => k.product)).toEqual(["prod_a", "prod_c"])
  wrong.mockRestore()
})

it("says what is left of a few kinds in one channel, and nothing of what isn't known, counted or there", async () => {
  const kind = (sku: string, more: object = {}) => ({ id: `v_${sku}`, sku, ...more })
  put(productOf("prod_a", [kind("A", { parts: [{ at: { sloc_one: [7, 3] } }] }), kind("B", { counted: false }), kind("C", { parts: [{ at: { sloc_far: [8, 0] } }] }), kind("D")]), productOf("prod_b", [kind("E", { parts: [{ at: { sloc_two: [6, 0] } }] })], { sales_channels: [{ id: "sc_two" }] }))
  const skus = ["A", "B", "C", "E"], left = async (channel: string) => { const x = await stock.left(channel, skus); return [x.readAt !== null, Object.fromEntries(x.pieces)] }
  expect(await left("sc_one")).toEqual([false, {}]); await left("sc_two"); await look()
  expect(await left("sc_one")).toEqual([true, { A: 4 }]); expect(await left("sc_two")).toEqual([true, { E: 6 }])
})

it("learns whose the stock is, also when that is said only later", async () => {
  const registry = on.app.get(Registry), store = await registry.houseStore("late"), whose = async () => (await Promise.all(["channels", "variants", "days", "out_days"].map(async (t) => (await db.pool.query(`select distinct store from stock.${t}`)).rows))).flat()
  put(productOf("prod_a", [{ id: "v_a", parts: [{ at: { sloc_one: [0, 0] } }] }])); await of(); await look(); expect(await whose()).toEqual(Array(4).fill({ store: null }))
  await registry.name(store.id, { system: "medusa", kind: "sales_channel", theirs: "sc_one" }, "test"); const events = on.app.get(Events); while (await events.runOne());
  expect(await whose()).toEqual(Array(4).fill({ store: store.id })); await look(); expect((await of()).kinds).toHaveLength(1)
})

it("counts a day as out of stock only when nobody could buy at any look of it", async () => {
  const set = (left: number) => put(productOf("prod_a", [{ id: "v_a", parts: [{ at: { sloc_one: [left, 0] } }] }, { id: "v_b" }]))
  const days = async () => (await of()).kinds.map((k) => k.out_days)
  set(0); await of(); await look(); expect(await days()).toEqual([1, 0]); expect((await of()).kinds[0]).toMatchObject({ seen_in_stock: false })
  set(4); await look(); expect(await days()).toEqual([0, 0])
  set(0); await look(); expect(await days()).toEqual([0, 0]); expect((await of()).kinds[0]).toMatchObject({ available: 0, seen_in_stock: true })
  // The next day begins anew, and only days of the period count.
  await db.pool.query("update stock.days set day = day - 1"); await look(); expect(await days()).toEqual([1, 0]); expect((await of()).daysRead).toBe(2)
  await db.pool.query("update stock.out_days set day = day - 20"); expect(await days()).toEqual([0, 0])
  await db.pool.query("update stock.out_days set day = day - 500"); await look(); expect((await db.pool.query("select 1 from stock.out_days where day < current_date - 400")).rowCount).toBe(0)
})
