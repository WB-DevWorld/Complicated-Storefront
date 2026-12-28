// An outside seller's offer in Medusa. With MEDUSA_TRIAL_URL and MEDUSA_TRIAL_KEY the same tests run against a real one.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { Engine, engineDone, engineRefused } from "../src/engine/index.js"
import { Database, Events } from "../src/platform/index.js"
import { type Admin, pretendAdmin } from "./medusa-admin.js"
import { startBackend } from "./start.js"

const real = process.env.MEDUSA_TRIAL_URL ? { url: process.env.MEDUSA_TRIAL_URL, key: process.env.MEDUSA_TRIAL_KEY! } : null
let on: Awaited<ReturnType<typeof startBackend>>, db: Database, engine: Engine, events: Events, admin: Admin, heard: Record<string, any>[] = []
const business = `biz_${randomUUID()}`, store = `sto_${randomUUID()}`, place = `plc_${randomUUID()}`
const want = (kind: string, id: string, facts: object) => db.as("sales", (tx) => engine.want(tx, { kind, id, business, facts, about: "" }))
const work = async () => { await db.pool.query("update platform.jobs set run_after = now() where done_at is null"); while (await events.runOne()); }
const auth = () => ({ authorization: `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}`, "content-type": "application/json" })
const get = async (path: string) => (await fetch(`${admin.url}/admin/${path}`, { headers: auth() })).json() as Promise<any>
const tell = async (path: string, body: object) => (await fetch(`${admin.url}/admin/${path}`, { method: "POST", headers: auth(), body: JSON.stringify(body) })).json() as Promise<any>
beforeAll(async () => {
  on = await startBackend(); db = on.app.get(Database); engine = on.app.get(Engine); events = on.app.get(Events); admin = await pretendAdmin(real)
  Object.assign(process.env, { MEDUSA_URL: admin.url, MEDUSA_ADMIN_KEY: admin.key })
  events.on(engineDone, "sales", "test-done", async (_, x) => { heard.push(x) })
  events.on(engineRefused, "sales", "test-refused", async (_, x) => { heard.push(x) })
})
beforeEach(() => { heard = []; admin.cutAfter = null })
afterAll(async () => { await admin.stop(); await on.stop() })

type V = { id: string; name: string | null; code: string | null; price: number | null; off: boolean; counted: { which: string; pieces: number } }
const version = (name: string | null, price: number | null, pieces: number, more: Partial<V> = {}): V => ({ id: `ver_${randomUUID()}`, name, code: null, price, off: false, counted: { which: "1", pieces }, ...more })
const offer = (versions: V[], more: object = {}) => { const id = `off_${randomUUID()}`; return { id, facts: { store, place, seller: "Kofi Pots", handle: `pot-${id.slice(-10)}`, language: "en", title: "Clay Pot", description: "Fired twice.", pictures: ["a".repeat(64)], currency: "GHS", onSale: true, versions, ...more } } }
const FIELDS = "id,title,status,metadata,thumbnail,images.url,images.rank,sales_channels.id,shipping_profile.id,options.values.value,variants.id,variants.sku,variants.title,variants.variant_rank,variants.options.value,variants.prices.amount,variants.prices.currency_code,variants.inventory_items.inventory_item_id,variants.inventory_items.inventory.location_levels.stocked_quantity"
const inMedusa = async (handle: string) => {
  const { products } = await get(`products?handle=${handle}&fields=${FIELDS}`); expect(products.length).toBeLessThan(2)
  const p = products[0]; if (!p) return null
  return { ...p, choices: p.options[0].values.map((v: any) => v.value).sort(), variants: p.variants.sort((a: any, b: any) => a.variant_rank - b.variant_rank).map((v: any) => ({ id: v.id, sku: v.sku, title: v.title, choice: v.options[0].value, prices: v.prices.map((x: any) => `${x.amount} ${x.currency_code}`), item: v.inventory_items[0].inventory_item_id, stock: v.inventory_items[0].inventory.location_levels.map((l: any) => l.stocked_quantity) })) }
}

it("waits for the store and the seller's place, then puts the whole offer on sale", async () => {
  const small = version("Small", 1250, 3), large = version("Large", 200_000, 0), { id, facts } = offer([small, large])
  await want("offer", id, facts); await work(); expect(heard).toEqual([]); expect(await inMedusa(facts.handle)).toBeNull()
  await want("channel", store, { name: "North", kind: "marketplace", pay: null }); await work(); await want("stock-place", store, { name: "North", country: "gh", city: null }); await want("shipping-profile", place, {}); await work(); await work()
  const made = Object.fromEntries(heard.map((h) => [h.kind, h.medusa])), there = await inMedusa(facts.handle)
  expect(there).toMatchObject({ id: made.offer, title: "Clay Pot", status: "published", sales_channels: [{ id: made.channel }], shipping_profile: { id: made["shipping-profile"] }, metadata: { core: { offer: id, store, place, seller: "Kofi Pots", language: "en" } }, choices: ["Large", "Small"] })
  expect(there.variants).toMatchObject([{ sku: small.id, title: "Small", choice: "Small", prices: ["12.5 ghs"], stock: [3] }, { sku: large.id, choice: "Large", prices: ["2000 ghs"], stock: [0] }])
  expect(await engine.ours("offer", there.id)).toEqual({ id, business }); expect(await engine.ours("version", there.variants[1].id)).toEqual({ id: large.id, business })
})

it("follows a change: new words, swapped names, another version, one taken off, and no version lost that an order may name", async () => {
  const a = version("Red", 500, 1), b = version("Blue", 600, 1), { id, facts } = offer([a, b]); await want("offer", id, facts); await work()
  const before = await inMedusa(facts.handle), c = version("Red", 900, 4)
  await want("offer", id, { ...facts, title: "Bowl", versions: [{ ...b, name: "Navy" }, c, { ...a, off: true }] }); await work()
  const after = await inMedusa(facts.handle); expect(heard.filter((h) => h.why)).toEqual([])
  expect(after).toMatchObject({ id: before.id, title: "Bowl", status: "published", choices: [a.id, "Navy", "Red"].sort() })
  expect(after.variants).toMatchObject([{ id: before.variants[1].id, sku: b.id, title: "Navy", choice: "Navy", prices: ["6 ghs"] }, { sku: c.id, choice: "Red", prices: ["9 ghs"], stock: [4] }, { id: before.variants[0].id, sku: a.id, prices: [], choice: a.id }])
  await want("offer", id, { ...facts, versions: [{ ...a, name: "Blue" }, { ...b, name: "Red" }, { ...c, off: true }] }); await work()
  expect((await inMedusa(facts.handle)).variants).toMatchObject([{ id: before.variants[0].id, choice: "Blue" }, { id: before.variants[1].id, choice: "Red" }, { choice: c.id }])
  // One forgotten: refused, and nothing changes. Medusa would delete it, with orders that name it.
  heard = []; await want("offer", id, { ...facts, title: "Plate", versions: [a, b] }); await work()
  expect(heard).toMatchObject([{ kind: "offer", id, why: expect.stringContaining("doesn't name") }])
  expect(await inMedusa(facts.handle)).toMatchObject({ title: "Clay Pot", variants: [{ sku: a.id }, { sku: b.id }, { sku: c.id }] })
})

it("gives Medusa the pictures in the seller's order, by addresses that only the shop can open", async () => {
  const [a, b, c] = ["a", "b", "c"].map((x) => x.repeat(64)) as [string, string, string], v = version(null, 500, 1), { id, facts } = offer([v], { pictures: [a, b, c] }), at = (hash: string) => `own:///${hash}/${facts.handle}.webp`
  const now = async () => { const p = await inMedusa(facts.handle); return [p.thumbnail, ...p.images.toSorted((x: any, y: any) => x.rank - y.rank).map((i: any) => i.url)] }
  await want("offer", id, facts); await work(); expect(await now()).toEqual([a, a, b, c].map(at))
  const { images } = await inMedusa(facts.handle); await want("offer", id, { ...facts, title: "Bowl" }); await work(); if (images[0].id) expect((await inMedusa(facts.handle)).images.map((i: any) => i.id).sort()).toEqual(images.map((i: any) => i.id).sort())
  await want("offer", id, { ...facts, pictures: [a, c, b] }); await work(); expect(await now()).toEqual([a, a, c, b].map(at))
  await want("offer", id, { ...facts, pictures: [b] }); await work(); expect(await now()).toEqual([b, b].map(at))
  await want("offer", id, { ...facts, pictures: [] }); await work(); expect(await now()).toEqual([null])
})

it("keeps the seller's own code beside our id, also when only the code changes", async () => {
  const v = version(null, 500, 3, { code: "POT-1" }), { id, facts } = offer([v]), said = async () => (await get(`products?handle=${facts.handle}&fields=variants.metadata`)).products[0].variants[0].metadata.core
  await want("offer", id, facts); await work(); expect(await said()).toEqual({ counted: "1", code: "POT-1" })
  await want("offer", id, { ...facts, versions: [{ ...v, code: "POT-2" }] }); await work(); expect(await said()).toEqual({ counted: "1", code: "POT-2" }); expect((await inMedusa(facts.handle)).variants[0].stock).toEqual([3])
  await want("offer", id, { ...facts, versions: [{ ...v, code: null }] }); await work(); expect((await said()).code ?? null).toBeNull()
})

it("sets a count once, so that what Medusa sold since isn't put back on the shelf", async () => {
  const v = version(null, 500, 10), { id, facts } = offer([v]); await want("offer", id, facts); await work()
  const { variants: [there] } = await inMedusa(facts.handle), { stock_locations: [{ id: shelf }] } = await get(`stock-locations?q=${store}&fields=id`)
  const stock = async () => (await inMedusa(facts.handle)).variants[0].stock
  await tell(`inventory-items/${there.item}/location-levels/${shelf}`, { stocked_quantity: 7 })
  await want("offer", id, { ...facts, versions: [{ ...v, price: 700 }] }); await work(); expect(await stock()).toEqual([7])
  await want("offer", id, { ...facts, versions: [{ ...v, counted: { which: "2", pieces: 10 } }] }); await work(); expect(await stock()).toEqual([10])
})

it("is a draft while it isn't on sale, and is made once when Medusa's answer never came", async () => {
  const v = version(null, 500, 2), { id, facts } = offer([v]); admin.cutAfter = "POST /admin/products"
  await want("offer", id, facts); await work(); expect(heard).toEqual([]); expect((await inMedusa(facts.handle)).status).toBe("draft")
  admin.cutAfter = null; await work(); expect(await inMedusa(facts.handle)).toMatchObject({ status: "published", variants: [{ stock: [2] }] })
  await want("offer", id, { ...facts, onSale: false }); await work(); expect((await inMedusa(facts.handle)).status).toBe("draft")
  await want("offer", id, facts); await work(); expect(await inMedusa(facts.handle)).toMatchObject({ status: "published", variants: [{ stock: [2] }] })
  // An address that somebody else's product has.
  const other = offer([version(null, 100, 1)], { handle: facts.handle }); heard = []; await want("offer", other.id, other.facts); await work()
  expect(heard).toMatchObject([{ kind: "offer", id: other.id, why: expect.stringContaining("has the address") }])
})

it("gives each place one shipping profile, also when it is asked for twice", async () => {
  const id = `plc_${randomUUID()}`; admin.cutAfter = "POST /admin/shipping-profiles"
  await want("shipping-profile", id, {}); await work(); admin.cutAfter = null; await want("shipping-profile", id, {}); await work()
  expect((await get(`shipping-profiles?name=${id}`)).shipping_profiles).toHaveLength(1)
})
