// Offers of outside businesses: what a seller may do, what the store decides, what a shopper sees, and who reaches whose.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { isBarcode } from "../src/catalogue/codes.js"
import { offerChanged, Offers, type Shown } from "../src/catalogue/index.js"
import { Database, Events, Rounds, type StoreId, type Whom } from "../src/platform/index.js"
import { Stock } from "../src/stock/index.js"
import { Engine } from "../src/engine/index.js"
import { Plans } from "../src/plans/index.js"
import { type Place, Registry, Rights } from "../src/registry/index.js"
import { pretendAdmin } from "./medusa-admin.js"
import { BACKEND_KEY, productOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database, offers: Offers, registry: Registry
let host: string, store: StoreId, ama: Place, kofi: Place
beforeAll(async () => {
  on = await startBackend(); db = on.app.get(Database); offers = on.app.get(Offers); registry = on.app.get(Registry)
  const business = async (name: string) => (await registry.makeBusiness({ name, country: "GH", by: "test" })).id
  const owner = await business("Host"), made = await registry.makeStore({ business: owner, key: "north", name: "North", kind: "marketplace", by: "test" }); host = owner; store = made.id
  await registry.changeStore(store, { status: "open", by: "test" })
  const seller = async (handle: string) => registry.makePlace({ store, business: await business(handle), name: handle, handle, by: "test" })
  ama = await seller("ama"); kofi = await seller("kofi")
})
afterAll(() => on.stop())

const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/catalogue/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const person = { id: "prs_7", name: "Efua Seller" }, clerk = { id: 9, name: "Yaw Store" }, picture = "a".repeat(64), other = "b".repeat(64)
const whole = { name: "Clay  Pot", description: "Fired twice.", pictures: [picture], versions: [{ code: "POT-1", price: "12.50", stock: "3" }] }
const make = async (p: Place, what: object = whole) => (await ask("make", { place: p.id, person, currency: "GHS", language: "en", what })).body.offer as string
const one = async (p: Place, offer: string) => (await ask("one", { place: p.id, offer })).body
/** A change by whoever looked at the newest. */
const save = async (p: Place, offer: string, what: object) => ask("save", { place: p.id, person, offer, revision: (await one(p, offer)).revision, what })
const move = async (p: Place, offer: string, to: string) => ask("move", { place: p.id, person, offer, revision: (await one(p, offer)).revision, to })
const decide = async (p: Place, offer: string, release = true, words?: string) => ask("decide", { shop: "north", person: clerk, offer, revision: (await one(p, offer)).revision, release, words })
const live = async (p: Place, what?: object) => { const offer = await make(p, what); expect((await move(p, offer, "ask")).status).toBe(200); expect((await decide(p, offer)).status).toBe(200); return offer }
const shown = async (offer: string): Promise<Shown | undefined> => (await offers.shown([offer]))[0]

it("answers only the dashboard, and never repeats what was typed", async () => {
  for (const what of ["list", "one", "make", "save", "move", "waiting", "look", "decide", "history", "history/taken"]) expect((await post(what, {}, "wrong")).status, what).toBe(401)
  const wrong = await ask("make", { place: ama.id, person, currency: "GHS", language: "en", what: { name: "Pot", more: "Secret" } }); expect(wrong.status).toBe(400); expect(JSON.stringify(wrong.body)).not.toContain("Secret")
})

it("shows an offer only after the seller asked and a person of the store let it", async () => {
  const offer = await make(ama); expect(offer).toMatch(/^off_/); expect(await shown(offer)).toBeUndefined()
  expect((await ask("waiting", { shop: "north" })).body.offers).toEqual([]); expect((await ask("look", { shop: "north", offer })).status).toBe(404)
  expect((await move(ama, offer, "ask")).status).toBe(200)
  expect((await ask("waiting", { shop: "north" })).body.offers).toMatchObject([{ id: offer, name: "Clay Pot", place: ama.id, seller: "ama" }]); expect(await shown(offer)).toBeUndefined()
  expect((await decide(ama, offer, false)).body.error).toMatch(/what has to change/)
  expect((await decide(ama, offer, false, "Whose photo is this?")).status).toBe(200); expect(await one(ama, offer)).toMatchObject({ state: "draft", asked: null, answer: "Whose photo is this?" })
  await move(ama, offer, "ask"); expect((await decide(ama, offer)).status).toBe(200)
  expect(await shown(offer)).toMatchObject({ offer, store, place: ama.id, matched: false, title: "Clay Pot", picture, condition: "new", price: 1250, currency: "GHS", from: false, inStock: true, codes: ["POT-1"], handle: `clay-pot-${offer.replaceAll("-", "").slice(-10)}` })
  expect(await offers.after(null, 10)).toEqual([offer]); expect(await offers.after(offer, 10)).toEqual([])
})

it("says all that is missing, before anybody of the store has to look", async () => {
  const offer = await make(ama, { name: "Bare" })
  const { status, body } = await move(ama, offer, "ask"); expect(status).toBe(400)
  for (const what of ["a description", "a picture", "a price for each version", "how many pieces"]) expect(body.error).toContain(what)
  await save(ama, offer, { description: "x", pictures: [picture], versions: [{ id: (await one(ama, offer)).versions[0].id, price: "1", stock: "0" }, { price: "2", stock: "1" }] })
  expect((await move(ama, offer, "ask")).body.error).toContain("a name of its own for each version")
})

it("lets prices and stock count at once, and words only after another look", async () => {
  const offer = await live(kofi, { ...whole, versions: [{ choice: "Small", code: "S", price: "10", stock: "0" }, { choice: "Large", code: "L", price: "1,250.00", stock: "2" }] }), [small, large] = (await one(kofi, offer)).versions
  expect(await shown(offer)).toMatchObject({ price: 125000, from: false, inStock: true })
  expect((await save(kofi, offer, { name: "Miracle pot", pictures: [other], versions: [{ id: small.id, stock: "5" }, { choice: "Huge", price: "3000", stock: "1" }] })).status).toBe(200)
  expect(await shown(offer)).toMatchObject({ title: "Clay Pot", picture, price: 1000, from: true, versions: [{ choice: "Small", inStock: true }, { choice: "Large" }] })
  expect(await one(kofi, offer)).toMatchObject({ name: "Miracle pot", changed: true, state: "live" })
  await move(kofi, offer, "ask"); expect((await ask("look", { shop: "north", offer })).body).toMatchObject({ offer: { name: "Miracle pot" }, shown: { title: "Clay Pot" } })
  await decide(kofi, offer); expect(await shown(offer)).toMatchObject({ title: "Miracle pot", picture: other, versions: [{}, {}, { choice: "Huge" }] }); expect((await one(kofi, offer)).changed).toBe(false)
  expect((await move(kofi, offer, "ask")).status).toBe(400)
  // Not on sale without a price, and not with nothing left.
  expect((await save(kofi, offer, { versions: [{ id: large.id, price: "" }] })).body.error).toMatch(/needs its price/)
  expect((await save(kofi, offer, { versions: (await one(kofi, offer)).versions.map((v: { id: string }) => ({ id: v.id, off: true })) })).body.error).toMatch(/Pause it instead/)
  expect((await save(kofi, offer, { versions: [{ id: large.id, off: true }] })).status).toBe(200); expect((await shown(offer))!.versions.map((v) => v.choice)).toEqual(["Small", "Huge"])
})

it("pauses, goes back on sale and ends, and is gone when the place may not sell", async () => {
  const offer = await live(ama, { ...whole, versions: [{ price: "5", stock: "1" }] })
  await move(ama, offer, "pause"); expect(await shown(offer)).toBeUndefined(); expect((await move(ama, offer, "pause")).status).toBe(409)
  await move(ama, offer, "resume"); expect(await shown(offer)).toBeDefined()
  await registry.changePlace(ama.id, { status: "paused", by: "test" }); expect(await shown(offer)).toBeUndefined(); await registry.changePlace(ama.id, { status: "active", by: "test" })
  await move(ama, offer, "end"); expect(await shown(offer)).toBeUndefined()
  for (const again of [await move(ama, offer, "resume"), await save(ama, offer, { name: "Again" })]) expect(again.status).toBe(409)
})

it("lets nobody overwrite what they haven't seen", async () => {
  const offer = await make(ama, { name: "Bowl" }), { revision } = await one(ama, offer), change = (name: string) => ask("save", { place: ama.id, person, offer, revision, what: { name } })
  expect((await Promise.all(["A", "B", "C"].map(change))).map((a) => a.status).sort()).toEqual([200, 409, 409])
  // The same again changes nothing.
  const now = await one(ama, offer); await save(ama, offer, { name: now.name }); expect((await one(ama, offer)).revision).toBe(now.revision)
})

it("refuses what can't be true, in words for the seller", async () => {
  const offer = await make(kofi, { name: "Cup", versions: [{ code: "CUP", price: "1", stock: "1" }] }), { id } = (await one(kofi, offer)).versions[0]
  for (const v of [{ price: "12.505" }, { price: "0" }, { price: "-1" }, { price: "ten" }, { price: "12,50" }, { stock: "1.5" }, { stock: "-1" }, { barcode: "4006381333932" }, { choice: "x".repeat(81) }]) expect(await save(kofi, offer, { versions: [{ id, ...v }] }), JSON.stringify(v)).toEqual({ status: 400, body: { error: expect.any(String) } })
  for (const what of [{ name: " " }, { name: "x".repeat(151) }, { name: "two\nlines" }, { pictures: ["https://example.test/x.jpg"] }, { versions: [{ id: `ver_${randomUUID()}`, price: "1" }] }]) expect((await save(kofi, offer, what)).status, JSON.stringify(what)).toBeGreaterThanOrEqual(400)
  expect((await save(kofi, offer, { versions: [{ id, barcode: "4006381333931" }] })).status).toBe(200); expect(isBarcode("4006381333931")).toBe(true)
  // A code of one's own is there once, whatever its case. Another seller may have the same.
  expect((await save(kofi, offer, { versions: [{ code: "cup", price: "2" }] })).status).toBe(409); await make(ama, { name: "Cup", versions: [{ code: "CUP" }] })
  expect((await save(kofi, offer, { versions: [{ code: "cup", price: "2" }, { id, off: true }] })).status).toBe(200)
})

it("lets a seller reach nothing of another, and answers as if it wasn't there", async () => {
  const offer = await live(kofi, { ...whole, versions: [{ price: "5", stock: "1" }] }), { revision } = await one(kofi, offer), none = { status: 404, body: { error: "There is no such offer here." } }
  expect(await ask("one", { place: ama.id, offer })).toEqual(none)
  expect(await ask("save", { place: ama.id, person, offer, revision, what: { name: "Mine" } })).toEqual(none); expect(await ask("move", { place: ama.id, person, offer, revision, to: "end" })).toEqual(none)
  expect(await ask("look", { shop: "elsewhere", offer })).toEqual(none); expect(await ask("list", { place: `plc_${randomUUID()}` })).toEqual(none)
  expect((await ask("list", { place: ama.id })).body.offers.map((o: { id: string }) => o.id)).not.toContain(offer)
})

it("keeps businesses apart in the database too, whatever a query forgets", async () => {
  const mine = await live(ama, { ...whole, versions: [{ price: "5", stock: "1" }] }), draft = await make(ama, { name: "Secret plan" })
  const TABLES = ["products", "versions", "sources", "said", "offers", "offer_versions", "figures", "history"], as = <T>(business: string, work: (q: (sql: string) => Promise<{ id: string }[]>) => Promise<T>) => db.within({ business } as Whom, "catalogue", async (tx) => work((sql) => tx.query(sql)))
  for (const table of TABLES) {
    expect(await as(`biz_${randomUUID()}`, (q) => q(`select * from catalogue.${table}`)), table).toEqual([])
    expect((await as(ama.business, (q) => q(`select * from catalogue.${table} where business <> '${ama.business}'`))), table).toEqual([])
    expect((await as(ama.business, (q) => q(`select * from catalogue.${table}`))).length, table).toBeGreaterThan(0)
  }
  // The store's owner: what was asked, never a draft.
  const seen = await as(host, (q) => q("select id from catalogue.offers")); expect(seen.map((o) => o.id)).toContain(mine); expect(seen.map((o) => o.id)).not.toContain(draft)
  expect(JSON.stringify(await as(host, (q) => q("select * from catalogue.said")))).not.toContain("Secret plan"); expect(await as(host, (q) => q("select * from catalogue.sources"))).toEqual([])
  expect(await as(host, (q) => q("update catalogue.offer_versions set price = 1 returning offer as id"))).toEqual([])
  await expect(as(kofi.business, (q) => q(`insert into catalogue.products (id, business) values ('prd_${randomUUID()}', '${ama.business}')`))).rejects.toThrow(/row-level security/)
  // What was said stays, also for its own business.
  for (const sql of ["update catalogue.said set value = '1'", "delete from catalogue.said", "delete from catalogue.figures"]) await expect(as(ama.business, (q) => q(sql))).rejects.toThrow(/permission denied/)
})

it("knows where each value came from, and what stood there before", async () => {
  const offer = await make(ama, { name: "First", brand: "Asanka", versions: [{ price: "5" }] }), { product, versions: [v] } = await one(ama, offer)
  await save(ama, offer, { name: "Second", brand: "", versions: [{ id: v.id, price: "6" }] })
  const rows = await db.pool.query("select s.code, s.state, s.value, f.way, f.person, f.who from catalogue.said s join catalogue.sources f on f.id = s.source where s.product = $1 order by s.id", [product])
  expect(rows.rows.map((r) => [r.code, r.state, r.value])).toEqual([["name", "value", "First"], ["brand", "value", "Asanka"], ["name", "value", "Second"], ["brand", "taken_back", null]]); expect(rows.rows[0]).toMatchObject({ way: "typed", person: "accesslobby:prs_7", who: "Efua Seller" })
  expect((await db.pool.query("select amount from catalogue.figures where offer = $1 order by id", [offer])).rows.map((r) => Number(r.amount))).toEqual([500, 600]); expect((await one(ama, offer)).brand).toBeUndefined()
})

it("says that shoppers may see something else exactly when they may", async () => {
  const events = on.app.get(Events), heard: string[] = []
  events.on(offerChanged, "catalogue", "test", async (_, { offer }) => { heard.push(offer) })
  while (await events.runOne());
  heard.length = 0
  const told = async (work: () => Promise<unknown>) => { await work(); while (await events.runOne()); return heard.splice(0).filter((o) => o === offer).length }
  const offer = await make(ama, { ...whole, versions: [{ price: "5", stock: "1" }] }), { id } = (await one(ama, offer)).versions[0]
  expect(await told(() => save(ama, offer, { versions: [{ id, price: "6" }] }))).toBe(0); expect(await told(() => move(ama, offer, "ask"))).toBe(0)
  for (const [work, times] of [[() => decide(ama, offer), 1], [() => save(ama, offer, { versions: [{ id, price: "7" }] }), 1], [() => save(ama, offer, { name: "Other words" }), 0], [() => move(ama, offer, "pause"), 1], [() => save(ama, offer, { versions: [{ id, stock: "9" }] }), 0], [() => move(ama, offer, "resume"), 1], [() => registry.changePlace(ama.id, { status: "paused", by: "test" }), 1], [() => registry.changePlace(ama.id, { status: "active", by: "test" }), 1], [() => move(ama, offer, "end"), 1]] as const) expect(await told(work), String(work)).toBe(times)
})

it("keeps a new seller to the store's limit, when they ask and when the store lets it through", async () => {
  const esi = await registry.makePlace({ store, business: (await registry.makeBusiness({ name: "Esi", country: "GH", by: "test" })).id, name: "Esi", handle: "esi", by: "test" }), limit = (offers: number | null) => registry.setLimits(esi.id, { offers, orders: null, until: null, by: "test" }), named = (name: string) => make(esi, { ...whole, name, versions: [{ price: "1", stock: "1" }] })
  await limit(1); const first = await named("First"), second = await named("Second")
  // Both at the same moment: one gets the last place.
  const both = await Promise.all([move(esi, first, "ask"), move(esi, second, "ask")]); expect(both.map((a) => a.status).sort()).toEqual([200, 409]); expect(JSON.stringify(both)).toContain("can have 1 offer at once")
  const [asked, left] = both[0]!.status === 200 ? [first, second] : [second, first]
  await limit(2); expect((await move(esi, left, "ask")).status).toBe(200); await limit(1); expect((await decide(esi, asked)).status).toBe(409)
  await limit(null); expect((await decide(esi, asked)).status).toBe(200); expect((await decide(esi, left)).status).toBe(200)
  // Changing what is on sale already is never stopped by it.
  await limit(1); await save(esi, left, { name: "Better" }); expect((await move(esi, left, "ask")).status).toBe(200); expect((await decide(esi, left)).status).toBe(200)
})

it("lets a store put its own goods on sale in one step, and only whoever may decide there", async () => {
  const business = (await registry.makeBusiness({ name: "Clay House", country: "GH", by: "test" })).id, shop = await registry.makeStore({ business, key: "clay-house", name: "Clay House", kind: "single", by: "test" }); await registry.changeStore(shop.id, { status: "open", by: "test" })
  const rights = on.app.get(Rights), owner = randomUUID(), writer = randomUUID(), decider = randomUUID(), stranger = randomUUID(), at = { store: shop.id }
  await rights.give(owner, at, { owner: true }, "test"); await rights.give(writer, at, { rights: ["offers.edit"] }, "test"); await rights.give(decider, at, { rights: ["offers.decide"] }, "test")
  const as = async (who: string, what: string, more: object = {}) => { const a = await fetch(`${on.address}/catalogue/${what}`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json", "x-person": who }, body: JSON.stringify({ store: shop.id, ...more }) }); return { status: a.status, body: await a.json() } }
  expect((await as(owner, "own")).body).toEqual({ place: shop.own, shop: "clay-house", name: "Clay House", ours: false, may: { edit: true, release: true }, sells: false }); expect((await as(writer, "own")).body.may).toEqual({ edit: true, release: false }); expect((await as(decider, "own")).status).toBe(403); expect((await as(stranger, "own")).status).toBe(404)
  const place = (await registry.place(shop.own))!, bare = await make(place, { name: "Bare" }), offer = await make(place), release = async (who: string, id = offer, p = place) => as(who, "own/release", { name: "Kwame", offer: id, revision: (await one(p, id)).revision })
  expect((await release(writer)).status).toBe(403); expect((await release(stranger)).status).toBe(404); expect((await release(owner, bare)).body.error).toMatch(/Missing: a description, a picture/); expect(await shown(offer)).toBeUndefined()
  expect((await release(owner)).status).toBe(200); expect(await shown(offer)).toMatchObject({ title: "Clay Pot", store: shop.id, place: shop.own }); expect((await release(owner)).body.error).toMatch(/everything already/)
  // New words wait until the same press, also when somebody asked for it.
  await save(place, offer, { name: "Clay bowl" }); expect(await shown(offer)).toMatchObject({ title: "Clay Pot" }); await move(place, offer, "ask"); expect((await release(owner)).status).toBe(200); expect(await shown(offer)).toMatchObject({ title: "Clay bowl" }); expect((await one(place, offer)).asked).toBeNull()
  // Never another's goods, whatever is named.
  const theirs = await make(ama, { name: "Bare" }); expect((await release(owner, theirs, ama)).status).toBe(404)
  // The plan's limit stops the next one, for whoever lets it through, and takes nothing off sale.
  const plans = on.app.get(Plans), { id: plan } = await plans.make({ name: "Small", words: "", by: "test", terms: { currency: "GHS", price: 0, percent: 0, fixed: 0, trialDays: 0, introMonths: 0, introPrice: 0, marketplace: false, limits: { products: 1, people: null, domains: null } } }); await plans.change(plan, { offered: true, by: "test" }); await plans.choose(business, shop.id, { plan, by: "test" })
  const more = await make(place, { ...whole, name: "Second", versions: [{ price: "1", stock: "1" }] }); expect((await release(owner, more)).body.error).toMatch(/plan allows 1 product\./); expect((await move(place, more, "ask")).status).toBe(409)
  await save(place, offer, { name: "Clay dish" }); expect((await release(owner)).status).toBe(200); await move(place, offer, "end"); expect((await release(owner, more)).status).toBe(200)
  await registry.setOurs(business, true, "test"); expect((await as(owner, "own")).body.ours).toBe(true); await save(place, more, { name: "Pot" }); expect((await release(owner, more)).body.error).toMatch(/come from the PIM/)
})

it("tells the history without a price or a word of the seller", async () => {
  const { lines } = (await ask("history", {})).body, words = lines.map((l: { words: string }) => l.words)
  expect(lines[0]).toMatchObject({ shop: "north", staff: null, who: "Efua Seller", what: "offers" }); expect(words.some((w: string) => w.startsWith("Let the offer clay-pot-"))).toBe(true); expect(JSON.stringify(lines)).not.toMatch(/Fired|1250|Whose photo/)
  // A draft that nobody of the store has seen says nothing there.
  await save(ama, await make(ama, { name: "Secret plan" }), { brand: "Asanka" }); expect(JSON.stringify((await ask("history", {})).body)).not.toContain("secret-plan")
  expect((await ask("history/taken", { ids: lines.map((l: { id: string }) => l.id) })).status).toBe(204)
})

it("tells the seller what customers can still have, but not what is older than their own count", async () => {
  const offer = await live(ama, { ...whole, versions: [{ choice: "Small", price: "10", stock: "5" }, { choice: "Large", price: "20", stock: "5" }] }), [small, large] = (await one(ama, offer)).versions, stock = on.app.get(Stock)
  expect(await one(ama, offer)).toMatchObject({ leftAt: null, versions: [{ left: null }, { left: null }] })
  await registry.name(store, { system: "medusa", kind: "sales_channel", theirs: "sc_one" }, "test"); expect((await one(ama, offer)).leftAt).toBeNull()
  // Asking followed the channel. The next look reads it. One that isn't in Medusa yet is not known, which isn't none.
  process.env.STOCK_SECONDS = "3600"; on.medusa.places = [{ id: "sloc_one", sales_channels: [{ id: "sc_one" }] }]; on.medusa.products.set("prod_pot", productOf("prod_pot", [{ id: "variant_small", sku: small.id, parts: [{ at: { sloc_one: [5, 5] } }] }]))
  const look = async () => { await db.pool.query("delete from platform.rounds; update stock.channels set due_at = now()"); await on.app.get(Rounds).due("stock.look") }
  try {
    await look(); expect(await one(ama, offer)).toMatchObject({ leftAt: expect.any(String), versions: [{ id: small.id, stock: 5, left: 0 }, { id: large.id, left: null }] })
    expect((await ask("list", { place: ama.id })).body.offers.find((o: { id: string }) => o.id === offer).versions[0].left).toBe(0); expect((await stock.left("sc_one", [])).pieces.size).toBe(0)
    await save(ama, offer, { versions: [{ id: small.id, price: "11" }] }); expect((await one(ama, offer)).versions[0].left).toBe(0)
    await save(ama, offer, { versions: [{ id: small.id, stock: "9" }] }); expect((await one(ama, offer)).versions[0].left).toBeNull()
    await look(); expect((await one(ama, offer)).versions[0].left).toBe(0)
  } finally { delete process.env.STOCK_SECONDS; on.medusa.products.clear(); on.medusa.places = [] }
})

it("puts in Medusa what the store let through and nothing else, and knows its number there", async () => {
  const events = on.app.get(Events), engine = on.app.get(Engine), admin = await pretendAdmin(), work = async () => { await db.pool.query("update platform.jobs set run_after = now() where done_at is null"); while (await events.runOne()); }
  const read = async (offer: string) => (await (await fetch(`${admin.url}/admin/products?handle=${(await one(ama, offer)).handle}`, { headers: { authorization: `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}` } })).json() as { products: any[] }).products[0]
  Object.assign(process.env, { MEDUSA_URL: admin.url, MEDUSA_ADMIN_KEY: admin.key })
  try {
    await db.as("sales", async (tx) => { for (const [kind, facts] of [["channel", { name: "North", kind: "marketplace", pay: null }], ["stock-place", { name: "North", country: "gh", city: null }]] as const) await engine.want(tx, { kind, id: store, business: host, facts, about: "" }) })
    const offer = await make(ama, { ...whole, versions: [{ price: "12.50", stock: "3" }] }); await work(); expect(await read(offer)).toBeUndefined()
    await move(ama, offer, "ask"); await decide(ama, offer); expect((await shown(offer))!.item).toBeNull(); await work(); await work()
    const there = await read(offer), { versions: [v] } = await one(ama, offer), count = async () => (await read(offer)).variants[0].inventory_items[0].inventory.location_levels[0]
    expect(there).toMatchObject({ title: "Clay Pot", status: "published", variants: [{ sku: v.id, prices: [{ currency_code: "ghs", amount: 12.5 }] }] }); expect(await count()).toMatchObject({ stocked_quantity: 3 }); expect((await shown(offer))!.item).toBe(there.id)
    // New words wait for the store, a price doesn't. A count is set when somebody counted again, also when the number is the same.
    admin.sell(v.id, 2); await save(ama, offer, { name: "Miracle pot", versions: [{ id: v.id, price: "11" }] }); await work()
    expect(await read(offer)).toMatchObject({ title: "Clay Pot", variants: [{ prices: [{ amount: 11 }] }] }); expect(await count()).toMatchObject({ stocked_quantity: 1 })
    await save(ama, offer, { versions: [{ id: v.id, stock: "3" }] }); await work(); expect(await count()).toMatchObject({ stocked_quantity: 3 })
    await move(ama, offer, "pause"); await work(); expect((await read(offer)).status).toBe("draft"); await move(ama, offer, "resume"); await work(); expect((await read(offer)).status).toBe("published")
    // "Sold by" follows the name of the place.
    const { name } = (await registry.place(ama.id))!, by = async () => (await read(offer)).metadata.core.seller
    expect(await by()).toBe(name); await registry.changePlace(ama.id, { name: "Ama and Daughters", by: "test" }); await work(); expect(await by()).toBe("Ama and Daughters"); await registry.changePlace(ama.id, { name, by: "test" })
    await registry.changePlace(ama.id, { status: "suspended", by: "test" }); await work(); expect((await read(offer)).status).toBe("draft"); await registry.changePlace(ama.id, { status: "active", by: "test" }); await work()
    // Somebody took the product out of Medusa. The platform sees that it is stuck, and the seller no reason that isn't theirs.
    admin.lose(there.id); await save(ama, offer, { versions: [{ id: v.id, price: "10" }] }); await work(); expect(await one(ama, offer)).toMatchObject({ stuck: true }); expect(JSON.stringify(await one(ama, offer))).not.toContain("not found")
  } finally { delete process.env.MEDUSA_URL; delete process.env.MEDUSA_ADMIN_KEY; await admin.stop() }
})
