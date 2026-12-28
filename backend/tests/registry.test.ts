import "reflect-metadata"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { businessId, type BusinessId, Database, Events, newBusinessId, newId, newPlaceId, newStoreId, placeId, type Whom } from "../src/platform/index.js"
import { Registry, selling } from "../src/registry/index.js"
import { freshDatabase } from "./start.js"

let fresh: Awaited<ReturnType<typeof freshDatabase>>, db: Database, events: Events, registry: Registry
beforeAll(async () => {
  fresh = await freshDatabase(); process.env.DATABASE_URL = fresh.url; db = new Database(); events = new Events(db); registry = new Registry(db, events)
  events.on(selling, "registry", "test", async () => {})
})
afterAll(async () => { await db.onApplicationShutdown(); await fresh.drop() })
beforeEach(() => db.pool.query("truncate platform.jobs"))

const by = "test", COUNTRY = { country: "GH", by }
const business = (name: string) => registry.makeBusiness({ name, ...COUNTRY })
/** The places of which `selling` was said, each once for each time. */
const said = async () => (await db.pool.query("select said->>'place' place from platform.jobs where handler = 'registry.test' order by id")).rows.map((r) => r.place as string)
const refused = (status: number, words: RegExp) => expect.objectContaining({ status, words: expect.stringMatching(words) })
let n = 0
/** A marketplace of one business with a seller of another, open. */
async function market() {
  const host = await business("Host"), seller = await business("Seller"), key = `market-${++n}`
  const store = await registry.makeStore({ business: host.id, key, name: "Market", kind: "marketplace", by })
  await registry.changeStore(store.id, { status: "open", by })
  const place = await registry.makePlace({ store: store.id, business: seller.id, name: "Seller", handle: "seller", by })
  await db.pool.query("truncate platform.jobs")
  return { host, seller, store, place }
}

it("makes ids that can't pass for each other", async () => {
  const id = newBusinessId()
  expect(businessId.safeParse(id).success).toBe(true); expect(placeId.safeParse(id).success).toBe(false); expect(businessId.safeParse(`${id}\n`).success).toBe(false)
  expect(newId("off")).toMatch(/^off_[0-9a-f-]{36}$/); expect(newBusinessId()).not.toBe(id)
  await expect(db.pool.query("select $1::platform.store_id", [id])).rejects.toThrow(/check constraint/)
  await expect(db.pool.query("select $1::platform.store_id", [newStoreId()])).resolves.toBeDefined()
})

it("gives every store the place of its own business, and only a marketplace others", async () => {
  const own = await business(" Own "), other = await business("Other")
  expect(own).toMatchObject({ name: "Own", status: "active", country: "GH" })
  const store = await registry.makeStore({ business: own.id, key: "one-shop", name: "One", by }), place = (await registry.place(store.own))!
  expect(store).toMatchObject({ kind: "single", status: "preparing", found: false, key: "one-shop" }); expect(place).toMatchObject({ own: true, business: own.id, host: own.id, sells: false })
  // Asked again, or by somebody else.
  expect((await registry.makeStore({ business: own.id, key: "one-shop", name: "One", by })).id).toBe(store.id)
  await expect(registry.makeStore({ business: other.id, key: "one-shop", name: "One", by })).rejects.toEqual(refused(409, /short name/))
  const join = () => registry.makePlace({ store: store.id, business: other.id, name: "Other", handle: "other", by })
  await expect(join()).rejects.toEqual(refused(409, /Only its own/))
  await registry.changeStore(store.id, { kind: "marketplace", by })
  // Two clicks at once make one place.
  expect(new Set((await Promise.all([join(), join(), join()])).map((p) => p.id)).size).toBe(1)
  await expect(registry.changeStore(store.id, { kind: "single", by })).rejects.toEqual(refused(409, /still have a place/))
  const third = await business("Third"); await expect(registry.makePlace({ store: store.id, business: third.id, name: "Third", handle: "other", by })).rejects.toEqual(refused(409, /in the address/))
  expect(await registry.placesIn(store.id)).toHaveLength(2); expect((await registry.placesOf(other.id)).map((p) => p.store)).toEqual([store.id]); expect((await registry.storesOf(own.id)).map((s) => s.id)).toEqual([store.id])
})

it("says when something may no longer be sold or may be again, whatever the reason", async () => {
  const { host, seller, store, place } = await market(), sells = async () => (await registry.place(place.id))!.sells
  expect(place.sells).toBe(true)
  const turns: [() => Promise<unknown>, () => Promise<unknown>, string[]][] = [
    [() => registry.changePlace(place.id, { status: "paused", by }), () => registry.changePlace(place.id, { status: "active", from: ["paused"], by }), [place.id]],
    [() => registry.changeBusiness(seller.id, { status: "suspended", by }), () => registry.changeBusiness(seller.id, { status: "active", by }), [place.id]],
    [() => registry.changeStore(store.id, { status: "paused", by }), () => registry.changeStore(store.id, { status: "open", by }), [place.id, store.own]],
    [() => registry.changeBusiness(host.id, { status: "suspended", by }), () => registry.changeBusiness(host.id, { status: "active", by }), [place.id, store.own]],
  ]
  for (const [stop, go, who] of turns) {
    await db.pool.query("truncate platform.jobs")
    await stop(); expect(await sells()).toBe(false); expect((await said()).sort()).toEqual(who.toSorted())
    await go(); expect(await sells()).toBe(true); expect(await said()).toHaveLength(who.length * 2)
  }
  await db.pool.query("truncate platform.jobs")
  await registry.changeBusiness(seller.id, { name: "New name", by }); await registry.changeStore(store.id, { found: true, by })
  expect(await said()).toEqual([])
  // Both begin again in the same moment: somebody says so.
  await registry.changeBusiness(seller.id, { status: "suspended", by }); await registry.changePlace(place.id, { status: "paused", by }); await db.pool.query("truncate platform.jobs")
  await Promise.all([registry.changeBusiness(seller.id, { status: "active", by }), registry.changePlace(place.id, { status: "active", by })])
  expect(await said()).toEqual([place.id])
})

it("lets nobody end a suspension by ending a pause, and stops a suspended business from beginning anything", async () => {
  const { seller, store, place } = await market()
  await registry.changePlace(place.id, { status: "suspended", by })
  await expect(registry.changePlace(place.id, { status: "active", from: ["paused"], by })).rejects.toEqual(refused(409, /is suspended/))
  await expect(registry.changePlace(place.id, { status: "paused", by })).rejects.toEqual(refused(409, /is suspended/))
  await expect(registry.changePlace(store.own, { status: "paused", by })).rejects.toEqual(refused(409, /own business/))
  await registry.changeBusiness(seller.id, { status: "suspended", by })
  await expect(registry.makeStore({ business: seller.id, key: "new-one", name: "New", by })).rejects.toEqual(refused(409, /suspended/))
  await expect(registry.changeBusiness(newBusinessId(), { status: "active", by })).rejects.toEqual(refused(404, /no such/))
})

it("keeps the terms of every day, and never guesses", async () => {
  const { store, place } = await market(), today = new Date().toISOString().slice(0, 10), later = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10)
  const terms = { firstDay: today, commission: 1250, fixed: 100, least: 50, most: null, currency: "GHS", onDelivery: false, payoutDays: 7 }
  expect(await registry.termsOf(place.id)).toBeNull(); expect(await registry.termsOf(store.own)).toMatchObject({ commission: 0, fixed: 0 })
  expect(await registry.setTerms(place.id, { ...terms, by })).toEqual(terms); await registry.setTerms(place.id, { ...terms, firstDay: later, commission: 1500, by })
  expect(await registry.termsOf(place.id)).toEqual(terms); expect((await registry.termsOf(place.id, later))!.commission).toBe(1500)
  await expect(registry.setTerms(place.id, { ...terms, firstDay: "2026-01-01", by })).rejects.toEqual(refused(409, /past/))
  await expect(registry.setTerms(store.own, { ...terms, by })).rejects.toEqual(refused(409, /own business/))
  await expect(registry.setTerms(place.id, { ...terms, currency: null, by })).rejects.toThrow(/check constraint/)
  await expect(db.as("registry", (tx) => tx.query("update registry.terms set commission = 0"))).rejects.toThrow(/permission denied/)
})

it("finds a business or store by the name another system uses, once each", async () => {
  const known = { system: "erpnext", kind: "company", theirs: "Example Ghana Ltd" }, make = () => registry.makeBusiness({ name: "Example", ...COUNTRY, known })
  const [a, b] = await Promise.all([make(), make()]); expect(a.id).toBe(b.id)
  const store = await registry.makeStore({ business: a.id, key: "named", name: "Named", by }), channel = { system: "medusa", kind: "sales_channel", theirs: "sc_1" }
  await registry.name(store.id, channel, by); await registry.name(store.id, channel, by)
  expect(await registry.known(channel)).toEqual({ business: a.id, store: store.id }); expect(await registry.known(known)).toEqual({ business: a.id, store: null }); expect(await registry.known({ ...channel, theirs: "sc_2" })).toBeNull()
  expect(await registry.nameOf(store.id, "medusa", "sales_channel")).toBe("sc_1"); expect(await registry.nameOf(a.id, "medusa", "sales_channel")).toBeNull(); expect(await registry.nameOf(a.id, "erpnext", "company")).toBe("Example Ghana Ltd")
  await expect(registry.name(a.id, channel, by)).rejects.toEqual(refused(409, /somebody else/)); await expect(registry.name(store.id, { ...channel, theirs: "sc_2" }, by)).rejects.toEqual(refused(409, /another name/))
})

it("keeps its part of another area's transaction only together with that area's own", async () => {
  const count = async () => (await db.pool.query("select count(*)::int n from registry.businesses")).rows[0].n, before = await count(), whom: Whom = { business: newBusinessId() }
  await expect(db.within(whom, "marketing", async (tx) => { await registry.makeBusiness({ name: "Half", ...COUNTRY }, tx); throw new Error("no") })).rejects.toThrow("no")
  expect(await count()).toBe(before)
  await db.within(whom, "marketing", async (tx) => {
    await registry.makeBusiness({ name: "Whole", ...COUNTRY }, tx)
    // And the caller has its own rights again, not the registry's.
    expect(await tx.query("select current_user::text who, platform.the_business() business, platform.everywhere() everywhere")).toEqual([{ who: "backend_marketing", business: whom.business, everywhere: false }])
  })
  expect(await count()).toBe(before + 1)
  await expect(db.within(whom, "marketing", async (tx) => { await registry.business(whom.business, tx); await tx.query("select 1 from registry.businesses") })).rejects.toThrow(/permission denied/)
})

// The attack: everything in the registry, by hand-written SQL, as a careless or planted query would do it.
it("reaches no row of another business, and none without saying for whom", async () => {
  const a = await market(), b = await market(), TABLES = ["businesses", "stores", "places", "terms", "names", "history"]
  for (const x of [a, b]) { await registry.setTerms(x.place.id, { firstDay: "2099-01-01", commission: 1, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 1, by }); await registry.name(x.store.id, { system: "test", kind: "shop", theirs: x.store.key }, by) }
  const see = (whom: Whom, table: string) => db.within(whom, "registry", (tx) => tx.query<{ row: string }>(`select t::text as row from registry.${table} t`)).then((r) => r.map((x) => x.row).join("\n"))
  for (const table of TABLES) for (const whom of [{ business: a.host.id }, { business: a.seller.id }, { business: a.host.id, store: a.store.id }, { business: a.seller.id, place: a.place.id }]) {
    const seen = await see(whom, table)
    for (const id of [b.host.id, b.seller.id, b.store.id, b.place.id, b.store.own]) expect(seen, `${table} for ${JSON.stringify(whom)}`).not.toContain(id)
  }
  expect(await see({ business: a.host.id }, "places")).toContain(a.place.id); expect(await see({ business: a.seller.id }, "stores")).toContain(a.store.id)
  // A seller sees its own place, and not who else sells there.
  expect(await see({ business: a.seller.id }, "places")).not.toContain(a.store.own); expect(await see({ business: a.seller.id }, "history")).not.toContain("Made the store")
  // Narrowed to a store or place of somebody else, it reaches nothing.
  expect(await see({ business: a.host.id, store: b.store.id }, "places")).toBe(""); expect(await see({ business: a.host.id, place: b.place.id }, "places")).toBe("")
  // Changing and planting.
  const as = (business: BusinessId, sql: string, values: unknown[] = []) => db.within({ business }, "registry", (tx) => tx.query(sql, values))
  expect(await as(a.host.id, "update registry.stores set name = 'Mine' returning id")).toEqual([{ id: a.store.id }])
  expect(await as(a.seller.id, "update registry.stores set name = 'Mine' returning id")).toEqual([]) // it may read it
  await expect(as(a.host.id, "insert into registry.places (id, store, business, host, name, handle) values ($1, $2, $3, $3, 'x', 'x')", [newPlaceId(), b.store.id, b.host.id])).rejects.toThrow(/row-level security/)
  // A store named with the wrong business is refused, even for the platform.
  await expect(db.as("registry", (tx) => tx.query("insert into registry.places (id, store, business, host, name, handle) values ($1, $2, $3, $4, 'x', 'x')", [newPlaceId(), b.store.id, a.seller.id, a.host.id]))).rejects.toThrow(/foreign key/)
  await expect(as(a.host.id, "delete from registry.places")).rejects.toThrow(/permission denied/)
  // Nobody said for whom.
  const lost = await db.whole(async (c) => { await c.query("set local role backend_registry"); return (await c.query("select (select count(*) from registry.places)::int + (select count(*) from registry.stores)::int + (select count(*) from registry.businesses)::int n")).rows[0].n })
  expect(lost).toBe(0)
  await expect(db.within({ business: "" as BusinessId }, "registry", async () => {})).rejects.toThrow("For which business?")
})

it("forgets for whom it worked before the connection is used again", async () => {
  await db.within({ business: newBusinessId() }, "registry", async () => {}); await db.as("registry", async () => {})
  const all = await Promise.all(Array.from({ length: 10 }, () => db.pool.query("select current_user = session_user as me, platform.everywhere() everywhere, platform.the_business() business")))
  for (const { rows } of all) expect(rows).toEqual([{ me: true, everywhere: false, business: null }])
})

it("limits a new seller until a time, and never the store's own business", async () => {
  const [host, seller] = [await registry.makeBusiness({ name: "Limits", country: "GH", by }), await registry.makeBusiness({ name: "New", country: "GH", by })], store = await registry.makeStore({ business: host.id, key: "limits", name: "Limits", kind: "marketplace", by })
  const { id } = await registry.makePlace({ store: store.id, business: seller.id, name: "New", handle: "new", by }), soon = new Date(Date.now() + 86_400_000)
  expect(await registry.limitsOf(id)).toEqual({ offers: null, orders: null })
  await registry.setLimits(id, { offers: 20, orders: null, until: soon, by }); expect(await registry.limitsOf(id)).toEqual({ offers: 20, orders: null })
  await registry.setLimits(id, { offers: 20, orders: 5, until: new Date(0), by }); expect(await registry.limitsOf(id)).toEqual({ offers: null, orders: null })
  await expect(registry.setLimits(store.own, { offers: 1, orders: 1, until: null, by })).rejects.toMatchObject({ status: 409 })
})

/** Tables that belong to nobody, and the search's copy of what every visitor may see: behind a wall Postgres couldn't use the index of words (SEARCH-ALL-STORES.md). Every other table of every area stands behind a wall. */
const NO_WALL = ["measuring.batches", "partners.carried", "plans.plans", "plans.rates", "plans.terms", "sales.copies", "sales.look", "sales.notices", "search.goods", "search.met", "search.sold_in", "search.stores", "search.words", "service.carried"]
it("has a wall around every table that isn't on the list", async () => {
  const { rows } = await db.pool.query("select c.oid::regclass::text name from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p') and n.nspname not in ('platform', 'public', 'information_schema') and n.nspname not like 'pg\\_%' and not c.relrowsecurity order by 1")
  expect(rows.map((r) => r.name)).toEqual(NO_WALL)
})
