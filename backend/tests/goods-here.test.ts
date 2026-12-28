// What sells, for the people of a store and of each seller in it: everybody sees their own goods and nobody another's.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { Totals } from "../src/measuring/index.js"
import { Database, Rounds } from "../src/platform/index.js"
import { type Place, Registry, Rights, type Store } from "../src/registry/index.js"
import { ordersUntil, soldAt } from "./sold.js"
import { BACKEND_KEY, productOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, registry: Registry, market: Store, single: Store, ama: Place, kofi: Place
const by = "test", boss = randomUUID(), seller = randomUUID(), other = randomUUID(), clerk = randomUUID(), packer = randomUUID(), alone = randomUUID()
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
const call = async (who: string | null, at: object, more: object = {}) => { const a = await fetch(`${on.address}/insight/goods/here`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json", ...(who ? { "x-person": who } : {}) }, body: JSON.stringify({ at, from: day(7), before: day(0), ...more }) }); return { status: a.status, body: await a.json() } }
beforeAll(async () => {
  on = await startBackend(); process.env.STOCK_SECONDS = "3600"; registry = on.app.get(Registry); const rights = on.app.get(Rights)
  const business = (name: string) => registry.makeBusiness({ name, country: "GH", by }), host = await business("Host"), a = await business("Ama"), k = await business("Kofi"), s = await business("Alone")
  market = await registry.makeStore({ business: host.id, key: "market", name: "Market", kind: "marketplace", by }); single = await registry.makeStore({ business: s.id, key: "single", name: "Single", by })
  ama = await registry.makePlace({ store: market.id, business: a.id, name: "Ama's Pots", handle: "ama", by }); kofi = await registry.makePlace({ store: market.id, business: k.id, name: "Kofi's Cloth", handle: "kofi", by })
  await rights.give(boss, { business: host.id }, { owner: true }, by); await rights.give(seller, { place: ama.id }, { owner: true }, by); await rights.give(other, { place: kofi.id }, { owner: true }, by); await rights.give(alone, { business: s.id }, { owner: true }, by)
  await rights.give(clerk, { place: ama.id }, { rights: ["reports.see"] }, by); await rights.give(packer, { place: ama.id }, { rights: ["orders.see"] }, by)
  on.medusa.places = [{ id: "sloc_one", sales_channels: [{ id: "sc_market" }, { id: "sc_single" }] }]
  for (const [id, channel] of [["prod_pot", "sc_market"], ["prod_bowl", "sc_market"], ["prod_cloth", "sc_market"], ["prod_lamp", "sc_single"]] as const) on.medusa.products.set(id, { ...productOf(id, id === "prod_bowl" ? [{ id: "prod_bowl_one", parts: [{ at: { sloc_one: [0, 0] } }] }] : undefined), sales_channels: [{ id: channel }] })
  await on.app.get(Database).as("engine", (tx) => tx.query("insert into engine.links (kind, id, business, medusa, version) values ('version', 'v1', $1, 'prod_pot_one', 1), ('version', 'v2', $1, 'prod_bowl_one', 1), ('version', 'v3', $2, 'prod_cloth_one', 1), ('parcel', 'v4', $1, 'prod_cloth_one', 1)", [a.id, k.id]))
  await soldAt(on, ama.id, "o1", 2, { product: "prod_pot", pieces: 3, goods: 6000 }); await soldAt(on, ama.id, "o2", 9, { product: "prod_bowl" }); await soldAt(on, kofi.id, "o3", 2, { product: "prod_cloth", pieces: 8, goods: 77_700 })
  await on.app.get(Totals).add({ batch: randomUUID(), totals: [{ shop: "market", day: day(1), country: "gh", steps: {}, sources: {}, emptyFor: {}, sold: { prod_cloth: 5 } }, { shop: "single", day: day(1), country: "gh", steps: {}, sources: {}, emptyFor: {}, sold: { prod_lamp: 4 } }] })
})
afterAll(() => on.stop())

it("says that nothing is known yet instead of nothing sold", async () => {
  expect(await call(seller, { place: ama.id })).toEqual({ status: 200, body: { name: "Market", seller: "Ama's Pots", notYet: true } })
  for (const [store, channel] of [[market, "sc_market"], [single, "sc_single"]] as const) await registry.name(store.id, { system: "medusa", kind: "sales_channel", theirs: channel }, by)
  // What the shop counted doesn't say whose it was, so only a store sees it, and the seller of a store with one.
  expect((await call(seller, { place: ama.id })).body).toEqual({ name: "Market", seller: "Ama's Pots", notYet: true })
  expect((await call(boss, { store: market.id })).body).toMatchObject({ name: "Market", seller: null, source: "counted", pieces: 5 })
  for (const at of [{ store: single.id }, { place: single.own }]) expect((await call(alone, at)).body).toMatchObject({ name: "Single", seller: null, source: "counted", pieces: 4 })
})

it("shows each seller their own goods, and the store everything", async () => {
  await ordersUntil(on, new Date(day(0))); await on.app.get(Rounds).due("stock.look")
  const mine = (await call(seller, { place: ama.id })).body
  expect(mine).toMatchObject({ source: "orders", complete: true, onSale: 2, soldOut: 1, pieces: 3, earlier: 1, best: [{ product: "prod_pot", pieces: 3, stock: "all", amounts: [{ currency: "GHS", amount: 6000 }] }], gone: [{ product: "prod_bowl", earlier: 1 }] })
  expect(JSON.stringify(mine)).not.toMatch(/cloth|Kofi|777/i)
  expect((await call(other, { place: kofi.id })).body).toMatchObject({ onSale: 1, soldOut: 0, pieces: 8, best: [{ product: "prod_cloth" }] })
  expect((await call(boss, { store: market.id })).body).toMatchObject({ seller: null, onSale: 3, soldOut: 1, pieces: 11, best: [{ product: "prod_cloth" }, { product: "prod_pot" }] })
  expect((await call(alone, { store: single.id })).body).toMatchObject({ source: "orders", onSale: 1, pieces: 0 })
})

it("shows amounts only to whoever may see them, and nothing to whoever may not look", async () => {
  const seen = (await call(clerk, { place: ama.id })).body; expect(seen).toMatchObject({ pieces: 3, best: [{ product: "prod_pot", amounts: null }] }); expect(JSON.stringify(seen)).not.toContain("6000")
  expect((await call(packer, { place: ama.id })).status).toBe(403)
  for (const [who, at] of [[seller, { place: kofi.id }], [seller, { store: market.id }], [clerk, { store: market.id }], [alone, { place: ama.id }], [boss, { store: single.id }]] as const) expect((await call(who, at)).status).toBe(404)
  expect((await call(null, { place: ama.id })).status).toBe(401)
  for (const wrong of [{ from: day(0) }, { from: day(500) }, { asked: [] }, { at: { business: market.business } }, { at: { place: ama.id, store: market.id } }]) expect((await call(seller, { place: ama.id }, wrong)).status, JSON.stringify(wrong)).toBe(400)
})
