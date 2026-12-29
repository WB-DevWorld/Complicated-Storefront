// Orders of several sellers: whose goods, whose delivery, and what goes back.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { Ledger, orderPaid, partClosed, partDelivered, partHeld, partRefunded, Payouts } from "../src/ledger/index.js"
import { Accounts, feesOf } from "../src/parts/accounts.js"
import { Customers } from "../src/parts/customers.js"
import { Parts } from "../src/parts/index.js"
import { amountsOf, chargeOf, shares, slice } from "../src/parts/split.js"
import { type BusinessId, Database, Events, type PlaceId, Rounds, type StoreId } from "../src/platform/index.js"
import { type Place, Registry, Rights, type Store } from "../src/registry/index.js"
import { orderWith, pretendOrders } from "./medusa-orders.js"
import { Whole } from "../src/sales/index.js"
import { wholeOf } from "../src/sales/whole.js"
import { BACKEND_KEY, startBackend } from "./start.js"
import { PAYSTACK_KEY, pretendPaystack } from "./paystack.js"

const QUOTE_KEY = "test-only-quotes-test-only-quotes-test-only", by = "test", person = { id: 1, name: "Esi" }
let on: Awaited<ReturnType<typeof startBackend>>, medusa: Awaited<ReturnType<typeof pretendOrders>>, db: Database, events: Events, parts: Parts, registry: Registry
let market: Store, single: Store, ama: Place, kofi: Place, heard: [string, any][], accounts: Map<PlaceId, string | null>

beforeAll(async () => {
  on = await startBackend(); medusa = await pretendOrders()
  Object.assign(process.env, { MEDUSA_URL: medusa.url, PARTS_SECONDS: "300", QUOTE_KEY })
  db = on.app.get(Database); events = on.app.get(Events); parts = on.app.get(Parts, { strict: false }); registry = on.app.get(Registry, { strict: false })
  for (const [name, e] of Object.entries({ paid: orderPaid, refunded: partRefunded, delivered: partDelivered, closed: partClosed, held: partHeld })) events.on<object>(e, "sales", `test-${name}`, async (_, said) => { heard.push([name, said]) })
  Object.assign(on.app.get(Accounts, { strict: false }), { of: async (_: StoreId, places: PlaceId[]) => ({ store: null, fee: null, places: new Map(places.flatMap((p) => (accounts.has(p) ? [[p, accounts.get(p)!] as const] : []))) }) })
  const business = (name: string) => registry.makeBusiness({ name, country: "GH", by }), [owner, a, k] = [await business("Market"), await business("Ama"), await business("Kofi")]
  market = await registry.makeStore({ business: owner.id, key: "market", name: "Market", kind: "marketplace", by }); single = await registry.makeStore({ business: a.id, key: "amas", name: "Ama's", by })
  for (const s of [market, single]) await registry.changeStore(s.id, { status: "open", by })
  await registry.name(market.id, { system: "medusa", kind: "sales_channel", theirs: "sc_market" }, by); await registry.name(single.id, { system: "medusa", kind: "sales_channel", theirs: "sc_single" }, by)
  const place = async (b: BusinessId, handle: string) => {
    const p = await registry.makePlace({ store: market.id, business: b, name: handle, handle, by })
    await registry.setTerms(p.id, { firstDay: new Date().toISOString().slice(0, 10), commission: 1000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 7, by })
    await db.pool.query("insert into engine.links (kind, id, business, medusa, version) values ('version', $1, $2, $3, 1), ('shipping-profile', $4, $2, $5, 1)", [randomUUID(), b, `variant_${handle}`, p.id, `sp_${handle}`])
    return p
  }
  ama = await place(a.id, "ama"); kofi = await place(k.id, "kofi")
})
beforeEach(() => { heard = []; accounts = new Map([[ama.id, "ACCT_ama"], [kofi.id, "ACCT_kofi"]]); Object.assign(medusa, { away: false, refuse: null, refunds: [] }); vi.spyOn(console, "error").mockImplementation(() => {}) })
afterAll(async () => { await medusa.stop(); await on.stop() })

const work = async () => { for (let i = 0; i < 4; i++) { await db.pool.query("update platform.jobs set run_after = now() where done_at is null and gave_up_at is null"); while (await events.runOne()); } }
const look = async (order: string) => { await db.as("parts", (tx) => events.say(tx, { name: "parts.look_again" }, { order })); await work() }
const whole = () => ({ business: market.business, store: market.id }), of = (p: Place) => ({ business: p.business, place: p.id })
const partsOf = async (order: string) => Object.fromEntries((await parts.list(whole(), { view: "all", page: 1 })).parts.filter((p) => p.order === order).map((p) => [p.place === ama.id ? "ama" : p.place === kofi.id ? "kofi" : "own", p])) as Record<"ama" | "kofi" | "own", Awaited<ReturnType<Parts["list"]>>["parts"][number]>
/** 99.98 and 37.50 of goods, 30 and 17 for delivery: 184.48. */
const basket = { lines: [{ id: "a", variant: "variant_ama", pieces: 2, total: 99.98, tax: 13.04087 }, { id: "k", variant: "variant_kofi", pieces: 3, total: 37.5, tax: 4.891304 }], deliveries: [{ id: "da", profile: "sp_ama", total: 30, tax: 3.913 }, { id: "dk", profile: "sp_kofi", total: 17, tax: 2.21739 }] }
async function order(more: Partial<Parameters<typeof orderWith>[1]> = {}) {
  const id = `order_${randomUUID().slice(0, 8)}`, tag = <T extends { id: string }>(x: T) => ({ ...x, id: `${x.id}_${id}` })
  const made = orderWith(id, { channel: "sc_market", ...basket, ...more, lines: (more.lines ?? basket.lines).map(tag), deliveries: (more.deliveries ?? basket.deliveries).map(tag) })
  medusa.orders.set(id, made); await look(id)
  return { id, made, line: (x: string) => `${x}_${id}` }
}
const said = (name: string) => heard.filter(([n]) => n === name).map(([, x]) => x)
const ask = (more: object = {}, key = QUOTE_KEY) => fetch(`${on.address}/medusa/quotes`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ session: "payses_1", channel: "sc_market", shop: null, currency: "GHS", total: 18448, test: true,
  lines: basket.lines.map(({ pieces: _, ...l }) => ({ ...l, title: "Goods" })), deliveries: basket.deliveries.map((d) => ({ ...d, name: "Delivery" })), ...more }) })

it("divides amounts so that the pieces always add up to what was charged", () => {
  const place = "plc_x" as PlaceId, leaves = [1 / 3, 1 / 3, 1 / 3, 10.005].map((total, i) => ({ id: String(i), place, kind: "goods" as const, total, tax: total / 6 })), charged = chargeOf(leaves, "GHS")
  expect(charged).toBe(1101); expect(amountsOf(shares(leaves, charged, "GHS")).total).toBe(1101)
  expect(() => shares(leaves, 1200, "GHS")).toThrow("customer was charged")
  for (let run = 0; run < 300; run++) {
    const some = Array.from({ length: 1 + (run % 7) }, (_, i) => { const total = Math.random() * 500; return { id: String(i), place, kind: "goods" as const, total, tax: total * 0.13 } }), c = chargeOf(some, "GHS"), all = shares(some, c, "GHS")
    expect(all.reduce((n, s) => n + s.total, 0)).toBe(c); expect(all.every((s) => s.tax >= 0 && s.tax <= s.total)).toBe(true)
  }
  // Three refunds of one piece each give back exactly the tax of three.
  expect(slice(100, 3, 0, 1) + slice(100, 3, 1, 1) + slice(100, 3, 2, 1)).toBe(100)
})

it("asks Medusa once for a new order, and again for whatever happens to it later", async () => {
  const facts = { item_total: 137.48, item_tax_total: 17.93, shipping_total: 47, shipping_tax_total: 6.13, discount_total: 0, total: 184.48 }, tell = async (id: string) => { await on.notice("order.placed", id, { channel: "sc_market" }); await work() }
  const place = (unpaid: boolean) => { const id = `order_${randomUUID().slice(0, 8)}`, tag = <T extends { id: string }>(x: T) => ({ ...x, id: `${x.id}_${id}` }); const made = orderWith(id, { channel: "sc_market", lines: basket.lines.map(tag), deliveries: basket.deliveries.map(tag), ...(unpaid && { payment: null }) }); medusa.orders.set(id, { ...made, ...facts }); return id }
  const id = place(false); medusa.read.length = 0
  await tell(id)
  expect(medusa.read).toEqual([id]); expect((await partsOf(id)).ama).toMatchObject({ state: "ready", goods: 9998, delivery: 3000 }); expect(said("paid")).toHaveLength(1)
  // Nothing of the customer is in what was kept for a moment, and it goes away.
  const copies = async () => JSON.stringify((await db.pool.query("select * from sales.copies")).rows)
  expect(await copies()).toContain(id); expect(await copies()).not.toMatch(/somebody@example|0200000000|1 Road/)
  await db.pool.query("update sales.copies set asked_at = now() - interval '2 days'"); await on.app.get(Rounds).due("sales.copies"); expect(await copies()).toBe("[]")

  // Paid later: the first answer said nothing of the money, so Medusa is asked once more by each of the two.
  const late = place(true); await tell(late); expect((await partsOf(late)).ama).toMatchObject({ state: "waiting" }); medusa.read.length = 0
  const { payment_collections } = orderWith(late, { channel: "sc_market", ...basket })
  medusa.orders.set(late, { ...medusa.orders.get(late)!, payment_collections: payment_collections.map((c: object) => ({ ...c, captured_amount: 184.48 })) }); await tell(late)
  expect(medusa.read).toEqual([late, late]); expect((await partsOf(late)).ama).toMatchObject({ state: "ready" })

  // It changes between our reading and the dividing: the copy is too old then, and isn't used.
  const quick = place(true); await on.notice("order.placed", quick, { channel: "sc_market" })
  while ((await db.pool.query("select 1 from platform.jobs where handler = 'sales.read-order' and done_at is null")).rowCount) await events.runOne()
  await db.pool.query("delete from parts.orders where id = $1", [quick]); await db.pool.query("update sales.orders set read_at = clock_timestamp() where id = $1", [quick])
  expect(await on.app.get(Whole, { strict: false }).copy(quick)).toBeNull(); await work()
})

it("makes one part for each seller, and tells the ledger once", async () => {
  const { id } = await order(), { ama: a, kofi: k } = await partsOf(id)
  expect(a).toMatchObject({ state: "ready", goods: 9998, delivery: 3000, pieces: 2, test: true }); expect(k).toMatchObject({ goods: 3750, delivery: 1700, pieces: 3 })
  await look(id)
  expect(said("paid")).toHaveLength(1)
  const [paid] = said("paid")
  expect(paid).toMatchObject({ order: id, reference: `random_${id}`, division: { amount: 18448, test: true, business: market.business, store: market.id } })
  expect(paid.division.parts.reduce((n: number, p: any) => n + p.goods + p.delivery + p.tax, 0)).toBe(18448)
  expect(paid.division.parts.find((p: any) => p.part === a.id)).toMatchObject({ place: ama.id, gross: 12998, share: null, terms: { commission: 1000 } })
})

it("shows a seller its own parts and nothing of the others, and answers 404 for them", async () => {
  const { id } = await order(), { ama: a, kofi: k } = await partsOf(id)
  expect((await parts.list(of(ama), { view: "all", page: 1 })).parts.every((p) => p.place === ama.id)).toBe(true)
  expect(await parts.one(of(ama), a.id)).toMatchObject({ receiver: { name: "Ama Test", town: "Accra", country: "GH" }, lines: [{ pieces: 2, left: 2, total: 9998 }] })
  for (const go of [() => parts.one(of(ama), k.id), () => parts.send(of(ama), k.id, person, { lines: [{ line: `k_${id}`, pieces: 1 }], carrier: null, tracking: null }), () => parts.refund(of(ama), k.id, person, { goods: 1, delivery: 0 }), () => parts.cancel(of(ama), k.id, person), () => parts.claim(of(ama), "ref_1", k.id, person)])
    await expect(go()).rejects.toMatchObject({ status: 404 })
  await expect(parts.send(of(ama), a.id, person, { lines: [{ line: `k_${id}`, pieces: 1 }], carrier: null, tracking: null })).rejects.toMatchObject({ status: 404 })
  // Every table: without a business there is no row, and a stranger finds none.
  const stranger = await registry.makeBusiness({ name: "Stranger", country: "GH", by })
  for (const t of ["orders", "parts", "lines", "parcels", "returns", "refunds", "loose_refunds", "holds", "quotes", "rules", "reach", "presses", "history"]) {
    expect([t, (await db.within({ business: stranger.id }, "parts", (tx) => tx.query(`select 1 from parts.${t}`))).length]).toEqual([t, 0])
    const none = await db.whole(async (c) => { await c.query("set local role backend_parts"); return (await c.query(`select 1 from parts.${t}`)).rowCount })
    expect([t, none]).toEqual([t, 0])
  }
  // The order as a whole is the store's.
  expect(await db.within({ business: ama.business }, "parts", (tx) => tx.query("select id from parts.orders where id = $1", [id]))).toEqual([])
})

it("sends one seller's goods in two parcels, and counts them as facts only when Medusa has them", async () => {
  const { id, made, line } = await order(), { ama: a, kofi: k } = await partsOf(id), send = (pieces: number) => parts.send(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces }], carrier: "Rider", tracking: "T1" })
  medusa.away = true
  const { parcel } = await send(1); await work()
  expect((await parts.one(of(kofi), k.id)).parcels).toMatchObject([{ state: "asked" }]); expect((await partsOf(id)).kofi.state).toBe("ready")
  await expect(send(3)).rejects.toMatchObject({ status: 409 })
  medusa.away = false; await work()
  expect((await parts.one(of(kofi), k.id)).parcels).toMatchObject([{ id: parcel, state: "sent", carrier: "Rider" }])
  expect(made.fulfillments).toMatchObject([{ option: "so_sp_kofi", metadata: { core_parcel: parcel }, items: [{ quantity: 1 }] }])
  const { parcel: second } = await send(2); await work()
  expect((await partsOf(id)).kofi.state).toBe("sent"); expect((await partsOf(id)).ama.state).toBe("ready")
  await parts.arrived(of(kofi), parcel, person); await work(); expect(said("delivered")).toEqual([])
  await parts.arrived(of(kofi), second, person); await parts.arrived(of(kofi), second, person); await work()
  expect((await partsOf(id)).kofi.state).toBe("delivered"); expect(said("delivered")).toMatchObject([{ part: k.id }]); expect(made.fulfillments).toHaveLength(2)
  expect((await parts.one(of(ama), a.id)).lines[0]!.left).toBe(2)
})

it("sends a parcel once more that came back, and begins no return days meanwhile", async () => {
  const { id, made, line } = await order(), { kofi: k } = await partsOf(id), lines = [{ line: line("k"), pieces: 2 }], send = (l: typeof lines, from: string) => parts.send(of(kofi), k.id, person, { lines: l, carrier: "Rider", tracking: from, from })
  const { parcel } = await send(lines, "one"); expect((await send(lines, "one")).parcel).toBe(parcel); await work()
  const rest = await send([{ line: line("k"), pieces: 1 }], "rest"); await work(); expect((await partsOf(id)).kofi.state).toBe("sent")
  await parts.cameBack(of(kofi), parcel, person, "Nobody was there"); await parts.cameBack(of(kofi), parcel, person, "Nobody was there"); await work()
  expect(await parts.one(of(kofi), k.id)).toMatchObject({ state: "ready", lines: [{ left: 2 }], parcels: [{ state: "back", problem: "Nobody was there" }, { state: "sent" }] })
  await expect(parts.arrived(of(kofi), parcel, person)).rejects.toMatchObject({ status: 409 }); await expect(send([{ line: line("k"), pieces: 1 }], "half")).rejects.toMatchObject({ status: 409 })
  // One of the two is cancelled, and the other goes out in the same parcel, which Medusa has already.
  await parts.cancel(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces: 1 }] }); await work()
  expect((await send([{ line: line("k"), pieces: 1 }], "two")).parcel).toBe(parcel); await work()
  expect(made.fulfillments).toHaveLength(2); expect((await partsOf(id)).kofi.state).toBe("sent"); expect(said("delivered")).toEqual([])
  const at = new Date(Date.now() - 3_600_000)
  await expect(parts.arrived(of(kofi), parcel, person, new Date(Date.now() + 3_600_000))).rejects.toMatchObject({ status: 400 })
  await parts.arrived(of(kofi), rest.parcel, person, at); await parts.arrived(of(kofi), parcel, person, at); await work()
  expect(said("delivered")).toEqual([{ part: k.id, at: at.toISOString() }]); await expect(parts.cameBack(of(kofi), parcel, person, "x")).rejects.toMatchObject({ status: 409 })
})

it("frees the goods again when Medusa refuses a parcel", async () => {
  const { id, line } = await order(), { ama: a } = await partsOf(id)
  medusa.refuse = "Not enough stock"
  await parts.send(of(ama), a.id, person, { lines: [{ line: line("a"), pieces: 2 }], carrier: null, tracking: null }); await work()
  expect(await parts.one(of(ama), a.id)).toMatchObject({ state: "ready", lines: [{ left: 2 }], parcels: [{ state: "cancelled", problem: expect.stringContaining("Not enough stock") }] })
})

it("pays back a part of one seller's part, once, and never more than is left", async () => {
  const { id } = await order(), { kofi: k } = await partsOf(id)
  await parts.refund(of(kofi), k.id, person, { goods: 1250, delivery: 0 }); await work(); await look(id)
  expect(medusa.refunds).toEqual([12.5])
  expect(said("refunded")).toMatchObject([{ part: k.id, amount: 1250 }])
  await expect(parts.refund(of(kofi), k.id, person, { goods: 2501, delivery: 0 })).rejects.toMatchObject({ status: 409 })
  // One that waits counts already, so that two people never pay it back twice.
  await parts.refund(of(kofi), k.id, person, { goods: 2500, delivery: 0 }); await expect(parts.refund(of(kofi), k.id, person, { goods: 1, delivery: 0 })).rejects.toMatchObject({ status: 409 })
  await parts.refund(whole(), k.id, person, { goods: 0, delivery: 1700 }); await work()
  const back = said("refunded"), part = said("paid")[0].division.parts.find((p: any) => p.part === k.id)
  // Everything went back, and with it exactly the tax.
  for (const what of ["goods", "delivery", "tax"]) expect(back.reduce((n, r) => n + r[what], 0)).toBe(part[what])
  expect((await partsOf(id)).ama.refunded).toBe(0); expect((await partsOf(id)).kofi.refunded).toBe(5450)
})

it("lets a refund be asked again after Medusa refused it", async () => {
  const { id } = await order(), { kofi: k } = await partsOf(id)
  medusa.refuse = "Paystack says no"; await parts.refund(of(kofi), k.id, person, { goods: 3750, delivery: 0 }); await work()
  expect((await parts.one(of(kofi), k.id)).refunds).toMatchObject([{ state: "refused", problem: expect.stringContaining("Paystack says no") }]); expect(said("refunded")).toEqual([])
  medusa.refuse = null; await parts.refund(of(kofi), k.id, person, { goods: 3750, delivery: 0 }); await work(); expect(medusa.refunds).toEqual([37.5])
})

it("cancels what can't be sent: money and delivery go back, and the shelf is free", async () => {
  const { id, line } = await order(), { ama: a, kofi: k } = await partsOf(id), shelf = (l: string, quantity: number) => medusa.reservations.push({ id: `res_${l}`, line_item_id: l, inventory_item_id: `iitem_variant_${l.startsWith("a") ? "ama" : "kofi"}`, quantity })
  shelf(line("a"), 2); shelf(line("k"), 3)
  await parts.cancel(of(ama), a.id, person); await work()
  expect((await partsOf(id)).ama).toMatchObject({ state: "cancelled", refunded: 12998 }); expect(medusa.refunds).toEqual([129.98])
  // One of three pieces: the delivery stays paid, because the rest is still sent.
  await parts.cancel(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces: 1 }] }); await work()
  expect(medusa.refunds).toEqual([129.98, 12.5]); expect(medusa.reservations.filter((r) => r.id.endsWith(id))).toMatchObject([{ quantity: 2 }])
  await parts.send(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces: 2 }], carrier: null, tracking: null }); await work()
  expect((await partsOf(id)).kofi).toMatchObject({ state: "sent", refunded: 1250 })
  await expect(parts.cancel(of(kofi), k.id, person)).rejects.toMatchObject({ status: 409 })
})

it("takes goods back: the money waits, goes back when they arrive, and is free afterwards", async () => {
  const { id, line } = await order(), { kofi: k } = await partsOf(id), all = [{ line: line("k"), pieces: 3 }], back = (pieces: number) => parts.askReturn(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces }], reason: "faulty" })
  await expect(back(1)).rejects.toMatchObject({ status: 409 })
  const { parcel } = await parts.send(of(kofi), k.id, person, { lines: all, carrier: null, tracking: null }); await work(); await parts.arrived(of(kofi), parcel, person); await work()
  const first = (await back(1)).return, second = (await back(1)).return
  await work()
  expect(said("held")).toMatchObject([{ part: k.id, held: true }]); await expect(back(2)).rejects.toMatchObject({ status: 409 })
  await expect(parts.receivedReturn(of(kofi), first, person, { delivery: false })).rejects.toMatchObject({ status: 409 })
  await expect(parts.decideReturn(of(ama), first, person, { to: "agree", answer: null })).rejects.toMatchObject({ status: 404 })
  await parts.decideReturn(of(kofi), first, person, { to: "agree", answer: null }); await parts.decideReturn(of(kofi), second, person, { to: "refuse", answer: "It was used" })
  await parts.receivedReturn(of(kofi), first, person, { delivery: false }); await expect(parts.receivedReturn(of(kofi), first, person, { delivery: false })).rejects.toMatchObject({ status: 409 })
  expect(said("held")).toHaveLength(1); await work()
  expect(medusa.refunds).toEqual([12.5]); expect(said("held").map((h) => h.held)).toEqual([true, false])
  expect((await parts.one(of(kofi), k.id)).returns.map((r) => r.state)).toEqual(["settled", "refused"])
})

it("closes a part only after the days to return, and not while something holds it", async () => {
  const { id, line } = await order(), { kofi: k } = await partsOf(id), close = async () => { await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("parts.close") }
  const { parcel } = await parts.send(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces: 3 }], carrier: null, tracking: null }); await work(); await parts.arrived(of(kofi), parcel, person); await work(); await close()
  expect((await partsOf(id)).kofi.state).toBe("delivered")
  await db.within({ business: market.business }, "parts", (tx) => parts.hold(tx, k.id, "dispute", true))
  await db.pool.query("update parts.parts set delivered_at = now() - interval '15 days' where id = $1", [k.id]); await close()
  expect((await partsOf(id)).kofi.state).toBe("delivered"); await expect(parts.askReturn(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces: 1 }], reason: "mind" })).rejects.toMatchObject({ status: 409 })
  await db.within({ business: market.business }, "parts", (tx) => parts.hold(tx, k.id, "dispute", false)); await close(); await work()
  expect((await partsOf(id)).kofi.state).toBe("closed"); expect(said("closed")).toMatchObject([{ part: k.id }]); expect((await parts.one(of(kofi), k.id)).receiver).toBeNull()
})

it("pays back what a dispute decided, with the decision or not at all", async () => {
  const { id } = await order(), { kofi: k } = await partsOf(id), decide = (amount: number, fail = false) => db.within({ business: market.business }, "sales", async (tx) => { await parts.settle(tx, k.id, amount, person); if (fail) throw new Error("The decision wasn't kept") })
  await expect(decide(4000, true)).rejects.toThrow("wasn't kept"); await work(); expect(medusa.refunds).toEqual([])
  await decide(4000); await work(); expect(medusa.refunds).toEqual([40]); expect((await parts.one(of(kofi), k.id)).refunds).toMatchObject([{ goods: 3750, delivery: 250, why: "dispute", state: "done" }])
  expect(await parts.part(k.id)).toMatchObject({ business: kofi.business, host: market.business, refunded: 4000, state: "ready" }); expect(await parts.part("prt_none")).toBeNull()
  expect(await parts.boughtBy(k.id, "Somebody@example.com")).toBe(true); expect(await parts.boughtBy(k.id, "other@example.com")).toBe(false); expect(await parts.boughtBy(k.id, "")).toBe(false)
})

it("takes the fixed amount of a store's plan once, however many sellers a basket has", () => {
  const plan = { percent: 250, fixed: 50, currency: "GHS" }
  expect(feesOf(plan, [100, 100, 100], "GHS").map((f) => f!.fixed)).toEqual([17, 16, 17]); expect(feesOf(plan, [18_448], "GHS")).toEqual([{ percent: 250, fixed: 50 }])
  expect(() => feesOf(plan, [100], "USD")).toThrow(); expect(feesOf(null, [1, 2], "USD")).toEqual([null, null])
})

it("asks a person whose money it is when somebody pays back in Medusa itself", async () => {
  const { id, made } = await order(), { kofi: k } = await partsOf(id), byHand = { id: `ref_hand_${id}`, amount: 5, status: "succeeded", created_at: new Date().toISOString() }
  made.payment_collections[0].payments[0].refunds.push(byHand); await look(id)
  expect(said("refunded")).toEqual([]); expect((await parts.troubles(whole())).refunds).toMatchObject([{ id: byHand.id, amount: 500 }])
  await parts.claim(whole(), byHand.id, k.id, person); await work()
  expect(said("refunded")).toMatchObject([{ part: k.id, amount: 500 }]); expect((await parts.troubles(whole())).orders.filter((o) => o.id === id)).toEqual([])
})

it("stops at an order it can't share out, and goes on when that is put right", async () => {
  const { id } = await order({ lines: [{ id: "x", variant: "variant_new", pieces: 1, total: 10 }] })
  expect(await partsOf(id)).toEqual({}); expect((await parts.troubles(whole())).orders).toMatchObject([{ id, trouble: expect.stringContaining("Nobody knows who sells") }]); expect(said("paid")).toEqual([])
  await db.pool.query("insert into engine.links (kind, id, business, medusa, version) values ('version', $1, $2, 'variant_new', 1)", [randomUUID(), kofi.business])
  const o = medusa.orders.get(id)!; o.shipping_methods = o.shipping_methods.slice(1); o.payment_collections[0].payments[0].captures = [{ amount: 27 }]
  await look(id); expect((await partsOf(id)).kofi).toMatchObject({ goods: 1000, delivery: 1700, state: "ready" }); expect((await parts.troubles(whole())).orders).toEqual([])
})

it("needs no link and no account in a store with one seller, and takes no commission", async () => {
  const { id } = await order({ channel: "sc_single" }), { parts: [p, ...more] } = await parts.list({ business: single.business, store: single.id }, { view: "all", page: 1 })
  expect(more).toEqual([]); expect(p).toMatchObject({ order: id, place: single.own, goods: 13748, delivery: 4700, state: "ready" })
  expect(said("paid")).toMatchObject([{ division: { parts: [{ commission: 0, share: null }] } }])
  // Paid back by hand there: it can only be this seller's.
  medusa.orders.get(id)!.payment_collections[0].payments[0].refunds.push({ id: "ref_one", amount: 137.48 + 20, status: "succeeded", created_at: new Date().toISOString() }); await look(id)
  expect(said("refunded")).toMatchObject([{ amount: 15748 }])
})

it("believes a shop's name on an order only within the business that owns the channel", async () => {
  await order({ metadata: { storefront: "amas" } })
  expect(said("paid")[0].division.store).toBe(market.id)
  const second = await registry.makeStore({ business: market.business, key: "market-two", name: "Two", by })
  heard = []; await order({ metadata: { storefront: "market-two" }, lines: [basket.lines[0]!], deliveries: [basket.deliveries[0]!] }); expect(said("paid")[0].division.store).toBe(second.id)
})

it("divides a payment when it begins, and uses that division for the order also when the terms are new", async () => {
  const answer = await ask(), quote = await answer.json() as { reference: string; shares: { account: string; share: number }[] }
  expect(answer.status).toBe(200); expect(quote.reference).toMatch(/^core-[0-9a-f-]{36}$/)
  // 129.98 less a tenth of the goods without tax, and the same for the other.
  expect(quote.shares.map((s) => s.account).sort()).toEqual(["ACCT_ama", "ACCT_kofi"]); expect(quote.shares.find((s) => s.account === "ACCT_kofi")!.share).toBe(5450 - 326)
  await registry.setTerms(kofi.id, { firstDay: new Date().toISOString().slice(0, 10), commission: 5000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 7, by })
  try {
    const { id } = await order({ payment: { data: { paystackTxRef: quote.reference, paystackTxData: { domain: "test" } } } }), { kofi: k } = await partsOf(id)
    expect(said("paid")[0].reference).toBe(quote.reference); expect(said("paid")[0].division.parts.find((p: any) => p.part === k.id)).toMatchObject({ share: 5450 - 326, account: "ACCT_kofi", terms: { commission: 1000 } })
    // Paystack gave Kofi the share already. An ordinary refund goes back all the same, and Kofi owes it.
    const before = await ledgerOf(kofi); await parts.refund(of(kofi), k.id, person, { goods: 3750, delivery: 0 }); await work(); expect(medusa.refunds).toEqual([37.5]); expect(await ledgerOf(kofi)).toBe(before - (3750 - 326))
    // The same payment for a second order, or for another basket.
    const { id: again } = await order({ payment: { data: { paystackTxRef: quote.reference } } }); expect(await partsOf(again)).toEqual({}); expect((await parts.troubles(whole())).orders).toContainEqual(expect.objectContaining({ id: again, trouble: expect.stringContaining("another basket") }))
  } finally { await registry.setTerms(kofi.id, { firstDay: new Date().toISOString().slice(0, 10), commission: 1000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 7, by }) }
})

it("begins no payment that it can't divide", async () => {
  const words = async (more: object) => { const a = await ask(more); return [a.status, (await a.json() as { error?: string }).error] }
  expect((await ask({}, "wrong")).status).toBe(401); expect((await ask({}, BACKEND_KEY)).status).toBe(401)
  expect(await words({ channel: "sc_nobody" })).toEqual([404, expect.stringContaining("no store")])
  expect(await words({ lines: [{ id: "z", variant: "variant_z", title: "Lamp", total: 137.48, tax: 0 }] })).toEqual([409, "Nobody knows who sells this: Lamp"])
  expect((await ask({ total: 20000 })).status).toBe(500)
  accounts.delete(kofi.id); expect(await words({})).toEqual([409, "Goods of kofi can't be paid for yet"]); accounts.set(kofi.id, "ACCT_kofi")
  await registry.changePlace(kofi.id, { status: "paused", by }); expect(await words({})).toEqual([409, "kofi doesn't sell at the moment"]); await registry.changePlace(kofi.id, { status: "active", by })
  delete process.env.QUOTE_KEY; expect((await ask()).status).toBe(404); process.env.QUOTE_KEY = QUOTE_KEY
})

it("tells the reports what was sold and what came back, and leaves tests out", async () => {
  const { id } = await order({ payment: { data: { paystackTxRef: "live", paystackTxData: { domain: "live" } } } })
  // Real money waits until the ledger may book it.
  expect((await parts.troubles(whole())).orders).toMatchObject([{ id, trouble: expect.stringContaining("Real payments") }, {}])
  process.env.LEDGER_LIVE = "yes"; await look(id); delete process.env.LEDGER_LIVE
  const { kofi: k } = await partsOf(id), day = { from: new Date(Date.now() - 86_400_000), before: new Date(Date.now() + 86_400_000) }
  await parts.cancel(of(kofi), k.id, person, { lines: [{ line: `k_${id}`, pieces: 1 }] }); await work(); await parts.refund(of(kofi), k.id, person, { goods: 500, delivery: 0 }); await work()
  const sold = await parts.sold({ store: market.id as StoreId, ...day })
  expect(sold.map((s) => s.order)).toEqual([id, id])
  expect(sold.find((s) => s.place === kofi.id)).toMatchObject({ pieces: 3, goods: 3750 - 489, piecesReturned: 1, refunded: 1750 - slice(489, 3750, 0, 1750), spread: true, state: "paid" })
  expect(sold.find((s) => s.place === ama.id)).toMatchObject({ refunded: 0, piecesReturned: 0 })
})

it("does nothing while it is switched off, and catches up afterwards", async () => {
  process.env.PARTS_SECONDS = ""
  const { id, made } = await order(); expect(await partsOf(id)).toEqual({})
  process.env.PARTS_SECONDS = "300"
  await db.as("sales", (tx) => tx.query("select 1")); on.medusa.orders.set(id, made)
  await db.pool.query("insert into sales.orders (id, channel, placed_at, currency, goods, delivery, tax, discount, total, paid, refunded, cancelled, read_at) values ($1, 'sc_market', now() - interval '11 minutes', 'GHS', 0, 0, 0, 0, 18448, 18448, 0, false, now())", [id])
  // One that came just now: its own news is on the way, so it isn't asked for a second time.
  await db.pool.query("insert into sales.orders (id, channel, placed_at, currency, goods, delivery, tax, discount, total, paid, refunded, cancelled, read_at) values ('order_just_now', 'sc_market', now(), 'GHS', 0, 0, 0, 0, 0, 0, 0, false, now())")
  const again = async () => (await db.pool.query("select 1 from platform.jobs where handler like '%look-again' and said->>'order' = 'order_just_now'")).rowCount
  expect(await parts.completeUntil()).toBeNull(); await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("parts.earlier"); await work()
  expect((await partsOf(id)).ama.state).toBe("ready"); expect(await parts.completeUntil()).toBeInstanceOf(Date)
  expect(await again()).toBe(0); expect(Date.now() - (await parts.completeUntil())!.getTime()).toBeGreaterThanOrEqual(600_000)
  // Later it is asked for like every other, in case the news never came.
  await db.pool.query("update sales.orders set placed_at = now() - interval '10 minutes 1 second' where id = 'order_just_now'"); await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("parts.earlier")
  expect(await again()).toBe(1)
})

it("answers the dashboard only, for a person who may, and only what has the right shape", async () => {
  const rights = on.app.get(Rights, { strict: false }), [boss, seller, helper] = [randomUUID(), randomUUID(), randomUUID()] as [string, string, string]
  await rights.give(boss, { business: market.business }, { owner: true }, "test"); await rights.give(seller, { place: ama.id }, { owner: true }, "test", undefined, "Esi Seller"); await rights.give(helper, { place: ama.id }, { rights: ["orders.see"] }, "test")
  const post = (path: string, body: object, who = boss, key = BACKEND_KEY) => fetch(`${on.address}/parts/${path}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-person": who }, body: JSON.stringify(body) })
  const store = { store: market.id }, mine = { place: ama.id }, status = async (...x: Parameters<typeof post>) => (await post(...x)).status
  expect(await status("list", { at: store, view: "all" }, boss, QUOTE_KEY)).toBe(401); expect(await status("list", { at: store, view: "all" }, "nobody")).toBe(401); expect(await status("list", { view: "all" })).toBe(400)
  const { ama: a, kofi: k } = await partsOf((await order()).id), list = await (await post("list", { at: store, view: "ready" })).json() as { parts: { id: string }[] }; expect(list.parts.map((p) => p.id)).toEqual(expect.arrayContaining([a.id, k.id]))
  // A seller sees neither the store nor another seller, and the store's owner nothing as if they were the seller.
  expect(await status("list", { at: store, view: "all" }, seller)).toBe(404); expect(await status("one", { at: mine, part: k.id }, seller)).toBe(404); expect(await status("one", { at: mine, part: a.id }, seller)).toBe(200); expect(await status("one", { at: mine, part: a.id }, boss)).toBe(404)
  expect(await status("refund", { at: mine, part: a.id, goods: 1.5, delivery: 0 }, seller)).toBe(400); expect(await status("refund", { at: mine, part: a.id, goods: 100, delivery: 0 }, helper)).toBe(403); expect(await status("refund", { at: mine, part: a.id, goods: 100, delivery: 0 }, seller)).toBe(200)
  const { lines } = await (await post("history", {})).json() as { lines: { id: string; who: string | null; staff: number | null; words: string }[] }; expect(lines.find((l) => l.who === "Esi Seller")).toMatchObject({ staff: null, words: expect.stringMatching(/order \d+$/) })
  expect(await status("history/taken", { ids: lines.map((l) => l.id) })).toBe(204)
})

it("does the work of a form once, however often it is sent", async () => {
  const { id, line } = await order(), { kofi: k } = await partsOf(id), key = randomUUID(), pay = (goods: number, by = key) => parts.refund(of(kofi), k.id, person, { goods, delivery: 0, key: by })
  const first = await pay(100); expect(await pay(100)).toEqual(first); await expect(pay(200)).rejects.toMatchObject({ status: 409 }); expect(await pay(100, randomUUID())).not.toEqual(first); await work()
  expect((await parts.one(of(kofi), k.id)).refunds).toHaveLength(2)
  const send = { lines: [{ line: line("k"), pieces: 1 }], carrier: null, tracking: null, key: randomUUID() }, sent = await parts.send(of(kofi), k.id, person, send); expect(await parts.send(of(kofi), k.id, person, send)).toEqual(sent)
  // The key of another form can't stand for this one.
  await expect(parts.cancel(of(kofi), k.id, person, { key })).rejects.toMatchObject({ status: 409 })
  // A form that was refused did nothing, so it may be sent again.
  const again = randomUUID(); await expect(pay(1_000_000, again)).rejects.toMatchObject({ status: 409 }); await expect(pay(50, again)).resolves.toHaveProperty("refund")
  await db.pool.query("update parts.presses set at = now() - interval '31 days'"); await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("parts.close"); expect((await db.pool.query("select 1 from parts.presses")).rowCount).toBe(0)
})

it("finds an order by its number, tells how long goods may come back, and that a parcel arrived before Medusa knows", async () => {
  const { id, made, line } = await order(), { kofi: k } = await partsOf(id), find = async (words: string) => (await parts.list(whole(), { view: "all", page: 1, find: words })).parts.map((p) => p.order)
  expect(new Set(await find(id))).toEqual(new Set([id])); expect(await find(`#${made.display_id}`)).toContain(id); expect(await find("no such")).toEqual([]); expect(await find("%")).toEqual([])
  expect((await parts.troubles(whole())).returnDays).toBe(14); await parts.setReturnDays(whole(), person, 7); expect((await parts.troubles(whole())).returnDays).toBe(7); await parts.setReturnDays(whole(), person, 14)
  const { parcel } = await parts.send(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces: 3 }], carrier: null, tracking: null }); await work(); medusa.away = true
  expect((await parts.one(of(kofi), k.id)).parcels).toMatchObject([{ arrived: false }]); await parts.arrived(of(kofi), parcel, person); expect((await parts.one(of(kofi), k.id)).parcels).toMatchObject([{ state: "sent", arrived: true }])
})

it("shows a customer each seller's part, and takes a return for it", async () => {
  const { id, line } = await order(), { ama: a, kofi: k } = await partsOf(id), post = async (what: string, body: object) => { const r = await fetch(`${on.address}/parts/customer/${what}`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() as any } }
  const seen = async () => { const { body } = await post("look", { shop: "market", order: id }); return { body, ama: body.parts.find((p: any) => p.id === a.id), kofi: body.parts.find((p: any) => p.id === k.id) } }
  expect((await seen()).kofi).toEqual({ id: k.id, seller: "kofi", place: kofi.id, own: false, state: "ready", deliveryBy: expect.any(String), lines: [{ line: line("k"), pieces: 3, back: 3 }], parcels: [], returns: [], refunded: 0, returnable: false, returnUntil: null })
  const back = { shop: "market", order: id, part: k.id, lines: [{ line: line("k"), pieces: 2 }], reason: "faulty", condition: "opened", note: "It hums", key: randomUUID() }
  expect((await post("return", back)).status).toBe(409)
  const { parcel } = await parts.send(of(kofi), k.id, person, { lines: [{ line: line("k"), pieces: 3 }], carrier: "Rider", tracking: "T9" }); await work(); await parts.arrived(of(kofi), parcel, person); await work()
  expect((await seen()).kofi).toMatchObject({ state: "delivered", returnable: true, returnUntil: expect.any(String), parcels: [{ carrier: "Rider", tracking: "T9", state: "delivered" }] }); expect((await seen()).ama).toMatchObject({ state: "ready", returnable: false })
  const made = await post("return", back); expect(made.status).toBe(200); expect(await post("return", back)).toEqual(made)
  expect((await seen()).kofi).toMatchObject({ lines: [{ back: 1 }], returns: [{ state: "asked", reason: "faulty", lines: [{ pieces: 2 }] }] }); expect((await seen()).body.parts.flatMap((p: any) => p.returns.map((r: any) => r.note))).toEqual([undefined])
  expect((await parts.one(of(kofi), k.id)).returns).toMatchObject([{ note: "It hums", condition: "opened" }]); expect((await post("return", { ...back, key: randomUUID() })).status).toBe(409)
  // Another store of the platform finds nothing, and one part can't stand for another order's.
  expect((await post("look", { shop: "amas", order: id })).body).toEqual({ parts: [] }); expect((await post("return", { ...back, shop: "amas", key: randomUUID() })).status).toBe(404); expect((await post("return", { ...back, order: "order_other", key: randomUUID() })).status).toBe(404)
  // The customer's own words go half a year after the return ended.
  await parts.decideReturn(of(kofi), made.body.return, person, { to: "refuse", answer: "It is meant to hum" }); expect((await seen()).kofi.returns).toMatchObject([{ state: "refused", answer: "It is meant to hum" }])
  await db.pool.query("update parts.returns set ended_at = now() - interval '181 days'"); await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("parts.close"); expect((await parts.one(of(kofi), k.id)).returns).toMatchObject([{ note: null, condition: "opened" }])
  // What was emptied for the customer (privacy.ts) stays empty when the order is read from Medusa again.
  await db.pool.query("update parts.returns set note = null, answer = null"); await db.pool.query("update parts.parcels set carrier = null, tracking = null"); await look(id)
  expect(await parts.one(of(kofi), k.id)).toMatchObject({ returns: [{ note: null, answer: null }], parcels: [{ carrier: null, tracking: null }] })
})

it("divides by the sellers' real accounts and the store's plan, and only while each account counts", async () => {
  const real = on.app.get(Accounts, { strict: false }), stand = real.of; delete (real as Partial<Accounts>).of
  const pay = await pretendPaystack(); const boss = randomUUID(), before = process.env.OWNER_PERSON_ID; Object.assign(process.env, { OWNER_PERSON_ID: boss, RECEIVING_KEY: PAYSTACK_KEY, RECEIVING_URL: pay.url })
  const post = async (what: string, body: object) => { const a = await fetch(`${on.address}/${what}`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json", "x-person": boss, "x-person-proven-at": new Date().toISOString() }, body: JSON.stringify(body) }); expect(a.status, what).toBe(200); return JSON.parse(await a.text()) as { id: string } }
  const account = async (name: string, number: string, place: PlaceId) => {
    pay.state.names.set(number, name); const { id } = await post("receiving/add", { place, currency: "GHS", bank: "230100", account: number, nameThere: name })
    await post("receiving/choose", { place, account: id }); return { id, code: ((await db.pool.query("select code from receiving.accounts where id = $1", [id])).rows[0] as { code: string }).code }
  }
  const words = async () => { const a = await ask(); return a.ok ? "divided" : ((await a.json()) as { error: string }).error }
  try {
    expect(await words()).toBe("This store can't take payments yet")
    const store = await account("Market", "0100000001", market.own), a = await account("Ama", "0100000002", ama.id)
    // An account alone isn't enough: nobody agreed yet what the platform takes.
    expect(await words()).toBe("This store can't take payments yet")
    const terms = { currency: "GHS", price: 0, percent: 250, fixed: 50, trialDays: 0, introMonths: 0, introPrice: 0, marketplace: true, limits: { products: null, people: null, domains: null } }
    const plan = await post("plans/make", { name: "Market", words: "For a test", terms }); await post("plans/change", { plan: plan.id, offered: true }); await post("plans/choose", { store: market.id, plan: plan.id })
    expect(await words()).toBe("Goods of kofi can't be paid for yet")
    const k = await account("Kofi", "0100000003", kofi.id), answer = await (await ask()).json() as { shares: { account: string; share: number }[]; bearer: string }
    const of = (code: string) => answer.shares.find((s) => s.account === code)!.share
    expect(answer.shares).toHaveLength(3); expect(answer.bearer).toBe(store.code)
    // Ten percent commission on the goods, and the platform keeps 2.5 percent of 184.48 and the fixed 0.50.
    const kept = 18448 - answer.shares.reduce((n, s) => n + s.share, 0); expect(Math.abs(kept - (461 + 50))).toBeLessThanOrEqual(1); expect(of(a.code)).toBeGreaterThan(of(k.code)); expect(of(store.code)).toBeGreaterThan(0)
    // Real money never goes by an account that was only tried, and nothing goes in a currency that the accounts don't have.
    expect(await real.of(market.id, [ama.id], { currency: "GHS", test: false })).toMatchObject({ store: undefined, places: new Map() }); expect(await real.of(market.id, [ama.id], { currency: "USD", test: true })).toMatchObject({ store: undefined, places: new Map() })
    // Stopped this second: the next payment doesn't begin.
    await post("receiving/status", { business: kofi.business, account: k.id, status: "stopped" }); expect(await words()).toBe("Goods of kofi can't be paid for yet")
    // An order that nobody divided is booked with the plan of its day all the same.
    const { id } = await order({ placedAt: new Date().toISOString() } as never); expect(said("paid").at(-1)).toMatchObject({ order: id, division: { account: null, share: null } }); expect(said("paid").at(-1).division.parts.reduce((n: number, p: any) => n + p.platformFee, 0)).toBeGreaterThan(500)
    // Our own companies are paid into the main account, and the platform takes nothing.
    const main = await post("receiving/main", { business: market.business, currency: "GHS" }); await post("receiving/choose", { place: market.own, account: main.id }); await db.pool.query("update receiving.choices set counts_from = now() where account = $1", [main.id])
    for (const test of [true, false]) expect(await real.of(market.id, [ama.id], { currency: "GHS", test })).toMatchObject({ store: null, fee: null })
  } finally { real.of = stand; for (const x of ["RECEIVING_KEY", "RECEIVING_URL"]) delete process.env[x]; if (before === undefined) delete process.env.OWNER_PERSON_ID; else process.env.OWNER_PERSON_ID = before; await pay.stop() }
})

it("lets a seller pay back only what is theirs still, and keeps payouts away from money that goes back", async () => {
  const payouts = on.app.get(Payouts, { strict: false }), host = { business: market.business }, propose = () => payouts.propose(host, "person-9", { id: randomUUID(), place: kofi.id, currency: "GHS" }), all = (l: string) => [{ line: l, pieces: 3 }]
  // Undivided at Paystack, so that the money waits for a payout. What this seller had from older orders is taken off first.
  await db.pool.query("update ledger.parts set free_at = now(), held = false where part in (select id from parts.parts where place = $1)", [kofi.id])
  const older = await ledgerOf(kofi), close = async (id: string) => { await db.pool.query("update parts.parts set delivered_at = now() - interval '15 days' where id = $1", [id]); await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("parts.close"); await work(); await db.pool.query("update ledger.parts set free_at = now() where part = $1", [id]) }
  const deliver = async (o: Awaited<ReturnType<typeof order>>, id: string) => { const { parcel } = await parts.send(of(kofi), id, person, { lines: all(o.line("k")), carrier: null, tracking: null }); await work(); await parts.arrived(of(kofi), parcel, person); await work() }
  if (older) await payouts.correct(host, "person-9", { id: randomUUID(), place: kofi.id, currency: "GHS", amount: -older, why: "Starts at nothing for this test" }).then((c) => payouts.decide(host, "person-8", c.id, true))
  expect(await ledgerOf(kofi)).toBe(0)

  const o = await order(), { kofi: k } = await partsOf(o.id); await deliver(o, k.id); await close(k.id); expect((await partsOf(o.id)).kofi.state).toBe("closed")
  // The store pays some back. Until Medusa has done it, the money waits, and no payout can take it.
  medusa.away = true; await parts.refund(whole(), k.id, person, { goods: 750, delivery: 0 }); await work()
  expect(said("held").at(-1)).toMatchObject({ part: k.id, held: true, why: "refund" }); await expect(propose()).rejects.toMatchObject({ status: 409 })
  medusa.away = false; await work(); expect(medusa.refunds).toEqual([7.5]); expect(said("held").at(-1)).toMatchObject({ part: k.id, held: false })
  // One that Medusa refused lets the money go again.
  medusa.refuse = "Paystack says no"; await parts.refund(whole(), k.id, person, { goods: 100, delivery: 0 }); await work(); medusa.refuse = null; expect(said("held").at(-1)).toMatchObject({ part: k.id, held: false })
  const paid = await propose(); await payouts.approve(host, "person-8", paid.id); await payouts.paid(host, "person-8", paid.id, "bank-1"); expect(await ledgerOf(kofi)).toBe(0)
  // Closed and paid out: only the store may.
  await expect(parts.refund(of(kofi), k.id, person, { goods: 1000, delivery: 0 })).rejects.toMatchObject({ status: 409, words: expect.stringContaining("closed") })

  // Two open orders, and a balance that bears only one of them.
  const [x, y] = [await order(), await order()], a = (await partsOf(x.id)).kofi, b = (await partsOf(y.id)).kofi, net = await ledgerOf(kofi)
  await payouts.correct(host, "person-9", { id: randomUUID(), place: kofi.id, currency: "GHS", amount: -net / 2, why: "As if it had been paid out" }).then((c) => payouts.decide(host, "person-8", c.id, true))
  medusa.away = true; await parts.cancel(of(kofi), a.id, person)
  // The first isn't booked yet, and counts.
  await expect(parts.cancel(of(kofi), b.id, person)).rejects.toMatchObject({ status: 409, words: expect.stringContaining("balance") }); expect((await parts.one(of(kofi), b.id)).refunds).toEqual([])
  medusa.away = false; await work(); expect(await ledgerOf(kofi)).toBe(0); await expect(parts.refund(of(kofi), b.id, person, { goods: 1, delivery: 0 })).rejects.toMatchObject({ status: 409 })
  await parts.cancel(whole(), b.id, person); await work(); expect((await partsOf(y.id)).kofi.state).toBe("cancelled"); expect(await ledgerOf(kofi)).toBe(-net / 2)
})
/** What the ledger says belongs to a seller. */
const ledgerOf = async (p: Place) => (await on.app.get(Ledger, { strict: false }).balances("platform", market.id, true)).sellers.find((s) => s.place === p.id)?.balance ?? 0

it("names goods once, and their version only when it says more", () => {
  const sent = orderWith("order_names", { channel: "sc", lines: ["Default variant", "Clay pot", "Large"].map((_, i) => ({ id: `i${i}`, variant: "v", pieces: 1, total: 1 })), deliveries: [] })
  sent.items.forEach((x: Record<string, unknown>, i: number) => Object.assign(x, { product_title: "Clay pot", variant_title: ["Default variant", "Clay pot", "Large"][i] }))
  expect(wholeOf(sent)!.lines.map((l) => l.title)).toEqual(["Clay pot", "Clay pot", "Clay pot, Large"])
})

it("shows an order as it was at one moment, also when it arrives while somebody looks", async () => {
  const { id, line } = await order(), { ama: a } = await partsOf(id), customers = on.app.get(Customers, { strict: false })
  await parts.send(of(ama), a.id, person, { lines: [{ line: line("a"), pieces: 2 }], carrier: null, tracking: null }); await work()
  const seller = async () => { const x = await parts.one(of(ama), a.id); return [x.state, x.parcels[0]?.state] }, customer = async () => { const x = (await customers.look({ shop: "market", order: id })).parts.find((p) => p.id === a.id)!; return [x.state, x.parcels[0]?.state] }
  for (const look of [seller, customer]) {
    await db.pool.query("update parts.parts set state = 'sent', delivered_at = null where id = $1", [a.id]); await db.pool.query("update parts.parcels set delivered_at = null where part = $1", [a.id])
    expect(await look()).toEqual(["sent", "sent"])
    // It has read the part, and stands before the parcels until both are different.
    const c = await db.pool.connect()
    try {
      await c.query("begin"); await c.query("lock table parts.parcels in access exclusive mode"); const seen = look()
      await vi.waitFor(async () => expect((await db.pool.query("select 1 from pg_locks where not granted and relation = 'parts.parcels'::regclass")).rowCount).toBe(1))
      await c.query("update parts.parts set state = 'delivered', delivered_at = now() where id = $1", [a.id]); await c.query("update parts.parcels set delivered_at = now() where part = $1", [a.id]); await c.query("commit")
      expect(await seen).toEqual(["sent", "sent"])
    } finally { c.release() }
    expect(await look()).toEqual(["delivered", "delivered"])
  }
  await expect(db.looking(of(ama), "parts", (tx) => tx.query("update parts.parcels set problem = 'x'"))).rejects.toThrow("read-only")
})
