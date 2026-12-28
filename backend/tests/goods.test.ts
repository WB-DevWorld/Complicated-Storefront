// What sells and what is missing: the calculation by itself, and the question the dashboard asks.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { goodsReport, soldCounted, soldFrom } from "../src/insight/goods.js"
import { Totals } from "../src/measuring/index.js"
import type { SoldLine } from "../src/parts/index.js"
import { Database, newId, newPlaceId, Rounds } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import type { Held } from "../src/stock/index.js"
import { BACKEND_KEY, productOf, startBackend } from "./start.js"

const PLACE = newPlaceId(), TODAY = new Date("2026-12-28T12:00:00Z")
const held = (product: string, variant: string, more: Partial<Held> = {}): Held => ({ product, variant, title: `Goods ${product}`, handle: product, on_sale: true, made_at: new Date("2026-01-01"), categories: [], variant_title: variant.toUpperCase(), sku: null, counted: true, backorder: false, placed: true, available: 10, first_day: "2026-10-01", seen_in_stock: true, out_days: 0, ...more })
const line = (product: string, more: Partial<SoldLine> = {}): SoldLine => ({ order: "o1", placedAt: "2026-12-20T10:00:00Z", currency: "GHS", product, variant: `${product}1`, title: product, pieces: 1, goods: 1000, place: PLACE, state: "paid", piecesReturned: 0, refunded: 0, ...more })
const report = (more: Partial<Parameters<typeof goodsReport>[0]> = {}) => goodsReport({ days: 30, from: "2026-11-28", now: new Map(), earlier: new Map(), kinds: [], asked: [], ...more }, TODAY)

it("counts what was paid for and kept, each currency by itself", () => {
  const sold = soldFrom([line("a", { pieces: 3, goods: 3000, piecesReturned: 1, refunded: 1000 }), line("a", { variant: "a2", currency: "USD", goods: 500 }), line("a", { state: "waiting", pieces: 9 }), line("a", { state: "lost", pieces: 9 }), line("b", { pieces: 2, piecesReturned: 2, refunded: 1000 })])
  expect(sold.get("a")).toEqual({ title: "a", pieces: 3, amounts: [{ currency: "GHS", amount: 2000 }, { currency: "USD", amount: 500 }], variants: new Map([["a1", 2], ["a2", 1]]) })
  const r = report({ now: sold, earlier: soldFrom([line("a")]), kinds: [held("a", "a1", { categories: ["Paint", "Tools"] }), held("a", "a2", { categories: ["Paint", "Tools"], available: 0 })] })
  // Everything of b came back, so it is no best seller.
  expect(r.best).toEqual([{ product: "a", title: "Goods a", handle: "a", pieces: 3, earlier: 1, amounts: [{ currency: "GHS", amount: 2000 }, { currency: "USD", amount: 500 }], stock: "some" }])
  expect(r.categories.map((c) => [c.name, c.pieces, c.amounts?.length])).toEqual([["Paint", 3, 2], ["Tools", 3, 2]]); expect(r).toMatchObject({ pieces: 3, earlier: 1 })
})

it("never makes an amount of pieces alone, and says when stock isn't known", () => {
  const r = report({ now: soldCounted(new Map([["a", 5], ["gone", 7]])), kinds: null })
  expect(r).toMatchObject({ onSale: null, soldOut: null, slow: [], gone: [], doubts: [], best: [{ product: "gone", title: null, amounts: null, stock: null }, { product: "a" }] }); expect(JSON.stringify(r)).not.toContain("amount\"")
  expect(report({ now: soldCounted(new Map([["a", 5]])), kinds: [held("a", "a1", { categories: ["Paint"] })] }).categories).toEqual([{ name: "Paint", pieces: 5, amounts: null }])
})

it("calls goods slow when their stock lasts more than half a year, and never what is new, sold out, not counted or not on sale", () => {
  const { slow } = report({ now: soldCounted(new Map([["pace", 1], ["quick", 5]])), kinds: [held("none", "n1", { available: 3 }), held("much", "m1", { available: 900 }), held("pace", "p1", { available: 7 }), held("pace", "p2", { available: 2 }), held("quick", "q1"), held("new", "w1", { made_at: new Date("2026-12-01") }), held("out", "o1", { available: 0 }), held("free", "f1", { counted: false, available: null }), held("draft", "d1", { on_sale: false })] })
  // Two kinds can be cut from one stock, so the fullest kind counts and not the sum.
  expect(slow.map((s) => [s.product, s.pieces, s.available, s.lasts])).toEqual([["much", 0, 900, null], ["none", 0, 3, null], ["pace", 1, 7, 210]])
})

it("lists what is sold out and wanted, by the kind where that is known", () => {
  const kinds = [held("a", "a1", { available: 0, out_days: 12 }), held("a", "a2"), held("b", "b1", { available: 0, out_days: 3 }), held("c", "c1", { available: 0 }), held("later", "l1", { available: 0, backorder: true }), held("d", "d1", { available: 0 })], asked = [{ product: "c", variant: "c1", people: 4 }, { product: "a", variant: "a2", people: 9 }, { product: "a", variant: null, people: 1 }, { product: "later", variant: "l1", people: 2 }]
  const counted = report({ now: soldCounted(new Map([["a", 5], ["later", 5]])), earlier: soldCounted(new Map([["b", 8]])), kinds, asked })
  expect(counted.gone.map((g) => [g.product, g.kinds, g.whole, g.pieces, g.earlier, g.people, g.days])).toEqual([["b", ["B1"], true, 0, 8, 0, 3], ["a", ["A1"], false, 5, 0, 1, 12], ["c", ["C1"], true, 0, 0, 4, 0]])
  expect(counted).toMatchObject({ onSale: 5, soldOut: 3 })
  // With order lines, only pieces of the kind that is gone count.
  expect(report({ now: soldFrom([line("a", { variant: "a2", pieces: 5 })]), kinds }).gone).toEqual([]); expect(report({ now: soldFrom([line("a", { variant: "a1", pieces: 5 })]), kinds }).gone).toMatchObject([{ product: "a", pieces: 5 }])
})

it("names the products whose stock says two things", () => {
  const { doubts } = report({ kinds: [held("mixed", "m1"), held("mixed", "m2", { counted: false, available: null }), held("bare", "", { counted: false, available: null, variant_title: null }), held("place", "p1", { placed: false, available: 0, seen_in_stock: false }), held("never", "n1", { available: 0, seen_in_stock: false }), held("lately", "l1", { available: 0, seen_in_stock: false, first_day: "2026-12-10" }), held("fine", "f1", { counted: false, available: null }), held("draft", "", { on_sale: false })] })
  expect(doubts.map((d) => [d.product, d.why, d.kinds])).toEqual([["bare", "none", []], ["place", "place", ["P1"]], ["never", "never", ["N1"]], ["mixed", "mixed", ["M2"]]])
})

it("cuts long lists and says how many there are", () => {
  const r = report({ now: soldCounted(new Map(Array.from({ length: 120 }, (_, i) => [`p${i}`, i + 1]))) }); expect(r.best).toHaveLength(50); expect(r.all.best).toBe(120); expect(r.best[0]!.pieces).toBe(120)
})

let on: Awaited<ReturnType<typeof startBackend>>
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
const call = async (body: object, key = BACKEND_KEY) => { const a = await fetch(`${on.address}/insight/goods`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: a.status, body: await a.json() } }
const week = { channel: "sc_one", shop: "north", from: day(7), before: day(0), asked: [] }
beforeAll(async () => {
  on = await startBackend(); process.env.STOCK_SECONDS = "3600"
  on.medusa.places = [{ id: "sloc_one", sales_channels: [{ id: "sc_one" }] }]; on.medusa.products.set("prod_a", productOf("prod_a")); on.medusa.products.set("prod_b", productOf("prod_b", [{ id: "v_b", parts: [{ at: { sloc_one: [0, 0] } }] }]))
  const row = (shop: string, ago: number, sold: Record<string, number>, country = "gh") => ({ shop, day: day(ago), country, steps: {}, sources: {}, emptyFor: {}, sold })
  await on.app.get(Totals).add({ batch: randomUUID(), totals: [row("north", 1, { prod_a: 2 }), row("north", 1, { prod_a: 1 }, "ng"), row("north", 7, { prod_b: 4 }), row("north", 8, { prod_a: 6 }), row("north", 15, { prod_a: 50 }), row("north", 0, { prod_a: 70 }), row("south", 1, { prod_a: 90 })] })
})
afterAll(() => on.stop())

it("answers for one shop and its whole days, and follows its stock from the first question on", async () => {
  const first = await call(week); expect(first).toMatchObject({ status: 200, body: { source: "counted", complete: false, ordersUntil: null, stockReadAt: null, stockDays: 0, onSale: null, pieces: 7, earlier: 6, best: [{ product: "prod_b", pieces: 4, title: null }, { product: "prod_a", pieces: 3, earlier: 6, amounts: null }] } })
  await on.app.get(Rounds).due("stock.look")
  const { body } = await call({ ...week, asked: [{ product: "prod_b", variant: "v_b", people: 2 }] })
  expect(body).toMatchObject({ onSale: 2, soldOut: 1, gone: [{ product: "prod_b", title: "Goods prod_b", pieces: 4, people: 2 }], best: [{ stock: "none" }, { stock: "all" }] }); expect(Date.now() - Date.parse(body.stockReadAt)).toBeLessThan(20_000)
})

it("answers only the dashboard, and refuses what doesn't fit", async () => {
  expect((await call(week, "wrong")).status).toBe(401)
  for (const wrong of [{ from: day(0) }, { from: day(500) }, { shop: "North!" }, { more: 1 }, { asked: [{ product: "p", variant: null, people: 0 }] }, { asked: [{ product: "p", variant: null, people: 1, name: "Ama" }] }]) expect((await call({ ...week, ...wrong })).status, JSON.stringify(wrong)).toBe(400)
  expect((await on.app.get(Database).pool.query("select channel from stock.channels")).rows).toEqual([{ channel: "sc_one" }])
})

/** An order of a store as the area `parts` keeps it: one line, paid unless said otherwise, placed so many days ago. */
async function sold(id: string, key: string, ago: number, more: { product?: string | null; pieces?: number; goods?: number; paid?: boolean; test?: boolean; back?: object } = {}) {
  const store = (await on.app.get(Registry).storeByKey(key))!, at = `${day(ago)}T10:00:00Z`, part = newId("prt"), goods = more.goods ?? 1000, five = [store.business, store.business, store.id, store.own]
  await on.app.get(Database).as("parts", async (tx) => {
    await tx.query("insert into parts.orders (id, number, business, store, currency, total, test, placed_at) values ($1, 1, $2, $3, 'GHS', $4, $5, $6)", [id, store.business, store.id, goods, more.test ?? false, at])
    await tx.query("insert into parts.parts (id, business, host, store, place, order_id, currency, placed_at, paid_at, test, goods, goods_tax, delivery, delivery_tax, state, return_days) values ($1, $2, $3, $4, $5, $6, 'GHS', $7, $8, $9, $10, 0, 0, 0, 'ready', 14)", [part, ...five, id, at, more.paid === false ? null : at, more.test ?? false, goods])
    await tx.query("insert into parts.lines (id, part, business, host, store, place, product, variant, title, pieces, total, tax) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0)", [`line-${id}`, part, ...five, more.product === undefined ? "prod_a" : more.product, more.product === null ? null : "prod_a_one", more.product === null ? "Paint, mixed by hand" : "Goods prod_a", more.pieces ?? 1, goods])
  })
}
const readUntil = (at: Date) => on.app.get(Database).as("parts", (tx) => tx.query("insert into parts.reach (complete_at) values ($1) on conflict (the_one) do update set complete_at = excluded.complete_at", [at]))

it("uses the lines of orders once they are read, and says up to when they are complete", async () => {
  const registry = on.app.get(Registry), north = (await registry.storeByKey("north"))!; await registry.houseStore("south")
  await sold("o1", "north", 2, { pieces: 2, goods: 9000 }); await sold("o2", "north", 9); await sold("o3", "north", 3, { product: null, goods: 500 })
  // Not paid, not real, today, and another shop's.
  await sold("o4", "north", 2, { paid: false, pieces: 9 }); await sold("o5", "north", 2, { test: true, pieces: 9 }); await sold("o6", "north", 0, { pieces: 9 }); await sold("o7", "south", 2, { pieces: 9 })
  // Never read to the end, and then nobody has said whose the channel is: that is no shop without sales.
  expect((await call(week)).body).toMatchObject({ source: "counted", complete: false, ordersUntil: null, pieces: 7 })
  await readUntil(new Date(`${day(1)}T12:00:00Z`)); expect((await call(week)).body).toMatchObject({ source: "counted", ordersUntil: null, pieces: 7 })
  await registry.name(north.id, { system: "medusa", kind: "sales_channel", theirs: "sc_one" }, "test")
  const { body } = await call(week); expect(body).toMatchObject({ source: "orders", complete: false, ordersUntil: `${day(1)}T12:00:00.000Z`, pieces: 3, earlier: 1 })
  expect(body.best).toEqual([{ product: "prod_a", title: "Goods prod_a", handle: "prod-a", pieces: 2, earlier: 1, amounts: [{ currency: "GHS", amount: 9000 }], stock: "all" }, { product: null, title: "Paint, mixed by hand", handle: null, pieces: 1, earlier: 0, amounts: [{ currency: "GHS", amount: 500 }], stock: null }])
  await readUntil(new Date(day(0))); expect((await call(week)).body).toMatchObject({ complete: true, ordersUntil: `${day(0)}T00:00:00.000Z` })
})

it("refuses another business's sales channel, and follows none that it refused", async () => {
  const registry = on.app.get(Registry), other = await registry.makeBusiness({ name: "Other", country: "GH", by: "test" }), store = await registry.makeStore({ business: other.id, key: "other", name: "Other", by: "test" })
  await registry.name(store.id, { system: "medusa", kind: "sales_channel", theirs: "sc_other" }, "test")
  expect((await call({ ...week, channel: "sc_other" })).status).toBe(404); expect((await call({ ...week, shop: "other" })).status).toBe(404)
  expect((await on.app.get(Database).pool.query("select channel from stock.channels")).rows).toEqual([{ channel: "sc_one" }])
})
