// The dashboard's brands and shops, taken over into the registry as they are now, however often they come.
import { afterAll, beforeAll, expect, it } from "vitest"
import { Database } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import type { List } from "../src/registry/listed.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database, registry: Registry
const take = async (list: List, key = BACKEND_KEY) => { const a = await fetch(`${on.address}/registry/listed`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(list) }); return { status: a.status, left: ((await a.json()) as { left?: object[] }).left } }
const brand = (id: number, more: Partial<List["brands"][number]> = {}) => ({ id, name: `Brand ${id}`, legalName: null, country: null, status: "active" as const, ...more })
const shop = (id: number, key: string, more: Partial<List["shops"][number]> = {}) => ({ id, key, name: key.toUpperCase(), brand: null, status: "open" as const, found: false, channel: null, ...more })
const store = async (key: string) => (await registry.storeByKey(key))!
const lines = async () => (await db.pool.query<{ n: number }>("select count(*)::int n from registry.history")).rows[0]!.n
beforeAll(async () => { on = await startBackend(); db = on.app.get(Database); registry = on.app.get(Registry) })
afterAll(() => on.stop())

it("makes each once, gives a store to its business when the dashboard names one, and changes nothing the second time", async () => {
  expect((await take({ brands: [], shops: [] }, "wrong")).status).toBe(401)
  expect(await take({ brands: [], shops: [shop(1, "north")] })).toEqual({ status: 200, left: [] })
  const first = await store("north"); expect(await registry.business(first.business)).toMatchObject({ name: "The platform" })
  const list = { brands: [brand(7, { country: "GH" })], shops: [shop(1, "north", { brand: 7, channel: "sc_1", found: true }), shop(2, "south", { brand: 7, channel: "sc_1", status: "preparing" })] }
  expect((await take(list)).left).toEqual([])
  const north = await store("north"), south = await store("south")
  expect(north).toMatchObject({ id: first.id, status: "open", found: true, name: "NORTH" }); expect(south).toMatchObject({ business: north.business, status: "preparing" })
  expect(await registry.business(north.business)).toMatchObject({ name: "Brand 7", country: "GH" })
  expect(await registry.known({ system: "medusa", kind: "sales_channel", theirs: "sc_1" })).toEqual({ business: north.business, store: north.id })
  const n = await lines(); expect((await take(list)).left).toEqual([]); expect(await lines()).toBe(n)
})

it("follows a new name, a pause and a suspension, and never lifts what the platform stopped", async () => {
  await take({ brands: [brand(7, { name: "New name", status: "suspended" })], shops: [shop(1, "north", { brand: 7, name: "Nord", status: "paused" })] })
  const north = await store("north"); expect(north).toMatchObject({ name: "Nord", status: "paused" }); expect(await registry.business(north.business)).toMatchObject({ name: "New name", status: "suspended", country: "GH" })
  await registry.changeStore(north.id, { status: "suspended", by: "test" })
  await take({ brands: [brand(7)], shops: [shop(1, "north", { brand: 7 })] })
  expect(await store("north")).toMatchObject({ name: "NORTH", status: "suspended" })
})

it("lets a shop change its short name only before it opened", async () => {
  const south = await store("south")
  expect((await take({ brands: [brand(7)], shops: [shop(2, "deep-south", { brand: 7 })] })).left).toEqual([])
  expect(await store("deep-south")).toMatchObject({ id: south.id, status: "open" }); expect(await registry.storeByKey("south")).toBeNull()
  expect((await take({ brands: [brand(7)], shops: [shop(2, "south", { brand: 7 })] })).left).toEqual([{ shop: "south", why: "This store is open, so its short name stays deep-south" }])
})

it("says which it couldn't take over, and goes on with the others", async () => {
  const { left } = await take({ brands: [brand(7), brand(8)], shops: [shop(2, "deep-south", { brand: 8 }), shop(3, "east", { brand: 7, channel: "sc_2" }), shop(4, "west", { brand: 8, channel: "sc_2" }), shop(5, "last", { brand: 9 }), shop(6, "sixth", { brand: 8 })] })
  expect(left).toEqual([{ shop: "deep-south", why: "This store belongs to another business" }, { shop: "last", why: "Its brand isn't in the list" }, ...["east", "west"].map((s) => ({ shop: s, why: "Shops of different brands share its sales channel in Medusa" }))])
  expect(await registry.known({ system: "medusa", kind: "sales_channel", theirs: "sc_2" })).toBeNull()
  expect(await store("east")).toMatchObject({ status: "open" }); expect(await store("sixth")).toMatchObject({ status: "open" })
})
