// What sellers offer, and the trips that the Delivery Engine makes: booked once, followed, called off, and never wrong twice.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { Options, Trips } from "../src/delivery/index.js"
import { orderPaid, partDelivered } from "../src/ledger/index.js"
import { Parts } from "../src/parts/index.js"
import { type BusinessId, Database, Events, Rounds } from "../src/platform/index.js"
import { type Place, Registry, Rights, type Store } from "../src/registry/index.js"
import { pretendHq } from "./hq.js"
import { orderWith, pretendOrders } from "./medusa-orders.js"
import { BACKEND_KEY, startBackend } from "./start.js"

const by = "test", person = { id: 1, name: "Esi" }
let on: Awaited<ReturnType<typeof startBackend>>, medusa: Awaited<ReturnType<typeof pretendOrders>>, hq: Awaited<ReturnType<typeof pretendHq>>, db: Database, events: Events, rounds: Rounds, parts: Parts, registry: Registry, options: Options, trips: Trips
let market: Store, ama: Place, kofi: Place, heard: [string, any][], minute = 0

beforeAll(async () => {
  on = await startBackend(); medusa = await pretendOrders(); hq = await pretendHq()
  Object.assign(process.env, { MEDUSA_URL: medusa.url, PARTS_SECONDS: "300", DELIVERY_SECONDS: "300" }, hq.env)
  const get = <T>(what: new (...x: any[]) => T) => on.app.get(what, { strict: false })
  db = get(Database); events = get(Events); rounds = get(Rounds); parts = get(Parts); registry = get(Registry); options = get(Options); trips = get(Trips)
  for (const [name, e] of Object.entries({ paid: orderPaid, delivered: partDelivered })) events.on<object>(e, "sales", `test-${name}`, async (_, said) => { heard.push([name, said]) })
  const business = (name: string) => registry.makeBusiness({ name, country: "GH", by }), [owner, a, k] = [await business("Market"), await business("Ama"), await business("Kofi")]
  market = await registry.makeStore({ business: owner.id, key: "market", name: "Market", kind: "marketplace", by }); await registry.changeStore(market.id, { status: "open", by })
  await registry.name(market.id, { system: "medusa", kind: "sales_channel", theirs: "sc_market" }, by)
  const place = async (b: BusinessId, handle: string) => {
    const p = await registry.makePlace({ store: market.id, business: b, name: handle, handle, by })
    await registry.setTerms(p.id, { firstDay: new Date().toISOString().slice(0, 10), commission: 1000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 7, by })
    for (const v of [handle, `${handle}2`]) await db.pool.query("insert into engine.links (kind, id, business, medusa, version) values ('version', $1, $2, $3, 1)", [randomUUID(), b, `variant_${v}`])
    await db.pool.query("insert into engine.links (kind, id, business, medusa, version) values ('shipping-profile', $1, $2, $3, 1)", [p.id, b, `sp_${handle}`])
    return p
  }
  ama = await place(a.id, "ama"); kofi = await place(k.id, "kofi")
  await hq.masters("origins", ["one", "two"].map((id) => ({ id, company: "Ama", country: "GH" })))
  const known = { delivery_class: "small_parcel", packed_weight_kg: 1, fulfilment_availability: "in_store", pickup_allowed: true, origin_id: "one" }
  await hq.masters("products", [{ product_code: "SKU-variant_ama", ...known }, { product_code: "SKU-variant_ama2", ...known, origin_id: "two" }, { product_code: "SKU-variant_kofi", ...known, delivery_class: "truck_load" }])
  await trips.setCarrier(whole(), ama.id, person, "market"); await trips.setCarrier(whole(), kofi.id, person, "market")
})
beforeEach(() => { heard = []; medusa.away = false; hq.cut = null; process.env.DELIVERY_HQ_URL = hq.env.DELIVERY_HQ_URL; vi.spyOn(console, "error").mockImplementation(() => {}) })
afterAll(async () => { await hq.stop(); await medusa.stop(); await on.stop() })

const work = async () => { for (let i = 0; i < 4; i++) { await db.pool.query("update platform.jobs set run_after = now() where done_at is null and gave_up_at is null"); while (await events.runOne()); } }
const whole = () => ({ business: market.business, store: market.id }), of = (p: Place) => ({ business: p.business, place: p.id })
/** The carrier is asked, and Medusa does what `parts` wants of it. */
const follow = async () => { await db.pool.query("update delivery.trips set look_at = now()"); await db.pool.query("delete from platform.rounds where name = 'delivery.follow'"); await rounds.due("delivery.follow"); await work() }
const at = () => new Date(Date.now() - 3600_000 + ++minute * 5000)
async function order(more: { lines?: any[]; delivery?: string; city?: string; region?: string } = {}) {
  const id = `order_${randomUUID().slice(0, 8)}`, lines = more.lines ?? [{ id: "a", variant: "variant_ama", pieces: 3, total: 90 }], handle = lines[0].variant.replace(/variant_|2$/g, "")
  const made = orderWith(id, { channel: "sc_market", lines: lines.map((l) => ({ ...l, id: `${l.id}_${id}` })), deliveries: [{ id: `d_${id}`, profile: `sp_${handle}`, total: more.delivery ? 0 : 10 }] })
  if (more.delivery) made.shipping_methods[0].name = more.delivery
  made.shipping_address.province = more.region ?? "Greater Accra"
  medusa.orders.set(id, made); await db.as("parts", (tx) => events.say(tx, { name: "parts.look_again" }, { order: id })); await work()
  const part = (await parts.list(whole(), { view: "all", page: 1 })).parts.find((p) => p.order === id)!.id
  const all = async () => (await trips.list(whole(), { view: "all", page: 1, part })).trips
  const record = async (n = 0) => (await db.pool.query("select record from delivery.trips where id = $1", [(await all())[n]!.id])).rows[0].record as string
  return { id, made, part, line: (x: string) => `${x}_${id}`, all, trip: async () => (await all())[0]!, now: () => parts.one(whole(), part), record,
    say: async (status: string, group = 0, n = 0, when = at()) => { await hq.event(await record(n), (await all())[n]!.groups[group]!.id, status, when); await follow() } }
}

it("books a paid part by itself, and sends the carrier no name, phone, street or price of goods", async () => {
  const o = await order(), t = await o.trip()
  expect(t).toMatchObject({ part: o.part, state: "booked", pickup: false, charged: 1000, cost: 1000, differs: [], trouble: null, groups: [{ lines: [{ line: o.line("a"), pieces: 3 }], parcel: null }] })
  expect(t.id).toMatch(/^dlv_/); expect(await o.now()).toMatchObject({ state: "ready", parcels: [] })
  const told = JSON.stringify(hq.asked)
  for (const secret of ["Ama Test", "0200000000", "1 Road", "somebody@example.com", "9000", "90.00"]) expect(told).not.toContain(secret)
  await db.as("parts", (tx) => events.say(tx, { name: "parts.changed" }, { part: o.part })); await work()
  expect(await o.all()).toHaveLength(1)
})

it("tells the order's part when the carrier has the goods and when they arrive, at the carrier's time", async () => {
  const o = await order()
  await o.say("packed"); expect((await o.now()).parcels).toEqual([]); expect(await o.trip()).toMatchObject({ state: "booked", groups: [{ status: "packed" }] })
  await o.say("handed_to_courier"); expect(await o.now()).toMatchObject({ state: "sent", parcels: [{ state: "sent" }] })
  await o.say("failed_attempt"); expect(await o.now()).toMatchObject({ state: "sent" }); expect((await o.trip()).groups[0]!.status).toBe("failed_attempt")
  const when = at(); await o.say("delivered", 0, 0, when)
  expect(await o.now()).toMatchObject({ state: "delivered", parcels: [{ state: "delivered" }] }); expect(await o.trip()).toMatchObject({ state: "ended", trouble: null, groups: [{ status: "delivered", at: new Date(Math.floor(when.getTime() / 1000) * 1000).toISOString().replace(".000", hq.real ? ".000" : `.${String(when.getMilliseconds()).padStart(3, "0")}`) }] })
  await follow(); await follow()
  expect(heard.filter(([n]) => n === "delivered")).toHaveLength(1)
})

it("sends and delivers at once when we only hear of the arrival", async () => {
  const o = await order(); await o.say("delivered")
  expect(await o.now()).toMatchObject({ state: "delivered", parcels: [{ state: "delivered" }] }); expect(heard.filter(([n]) => n === "delivered")).toHaveLength(1)
})

it("makes a new trip of what came back, and news of the first never counts for it", async () => {
  const o = await order(); await o.say("out_for_delivery"); const first = await o.record(), group = (await o.trip()).groups[0]!.id
  await o.say("returned_to_origin")
  expect(await o.now()).toMatchObject({ state: "ready", parcels: [{ state: "back" }], lines: [{ left: 3 }] }); expect(await o.all()).toMatchObject([{ state: "ended" }])
  await trips.book(whole(), o.part, person); await work()
  expect(await o.all()).toMatchObject([{ state: "booked", charged: 0, differs: [] }, { state: "ended" }])
  await expect(trips.book(whole(), o.part, person)).rejects.toMatchObject({ words: "Everything that is left is booked already" })
  await o.say("handed_to_courier"); expect(await o.now()).toMatchObject({ state: "sent" })
  // A late "delivered" of the first trip: it would begin the days until the seller is paid.
  await hq.event(first, group, "delivered", at()); await follow()
  expect(await o.now()).toMatchObject({ state: "sent" }); expect(heard.filter(([n]) => n === "delivered")).toEqual([])
  expect((await o.all())[1]).toMatchObject({ groups: [{ status: "returned_to_origin", attention: true }] })
  expect((await trips.list(whole(), { view: "trouble", page: 1, part: o.part })).trips).toHaveLength(1)
  await o.say("delivered"); expect(await o.now()).toMatchObject({ state: "delivered" })
})

it("follows each load of a trip apart", async () => {
  const o = await order({ lines: [{ id: "a", variant: "variant_ama", pieces: 2, total: 60 }, { id: "b", variant: "variant_ama2", pieces: 1, total: 20 }] })
  expect(await o.trip()).toMatchObject({ cost: 2000, charged: 1000, differs: ["amount_differs"], groups: [{}, {}] })
  await o.say("delivered", 0); expect(await o.now()).toMatchObject({ state: "ready", parcels: [{ state: "delivered" }] }); expect((await o.trip()).state).toBe("booked")
  await o.say("handed_to_courier", 1); await o.say("returned_to_origin", 1)
  expect((await o.now()).parcels.map((p) => p.state).sort()).toEqual(["back", "delivered"]); expect((await o.trip()).state).toBe("ended")
  const [again] = (await trips.book(whole(), o.part, person)).trips; await work()
  expect((await o.all()).find((t) => t.id === again)!.groups).toHaveLength(1)
  await o.say("delivered"); expect(await o.now()).toMatchObject({ state: "delivered" })
})

it("books once when an answer is lost, and waits while HQ is away", async () => {
  hq.cut = /confirm$/
  const o = await order(); expect(hq.cut).toBeNull(); expect(await o.trip()).toMatchObject({ state: "booked", trouble: null }); expect(await o.all()).toHaveLength(1)
  process.env.DELIVERY_HQ_URL = "http://127.0.0.1:9"
  const late = await order(); expect(await late.trip()).toMatchObject({ state: "asked", trouble: null, groups: [] })
  await follow(); expect(await o.trip()).toMatchObject({ state: "booked", trouble: null })
  process.env.DELIVERY_HQ_URL = hq.env.DELIVERY_HQ_URL; await work(); expect(await late.trip()).toMatchObject({ state: "booked" })
  // Medusa away in the same moment as the parcel leaves: nothing is lost, and nothing is said twice.
  medusa.away = true; await o.say("delivered"); expect((await o.trip()).groups[0]!.status).toBe("delivered")
  medusa.away = false; await work(); expect(await o.now()).toMatchObject({ state: "delivered", parcels: [{}] })
})

it("says in plain words why it can't be booked, and tries again when a person asks", async () => {
  const o = await order({ lines: [{ id: "k", variant: "variant_kofi", pieces: 1, total: 50 }] })
  expect(await o.trip()).toMatchObject({ state: "asked", trouble: "The Delivery Engine can't carry it: Goods variant_kofi, because its price has to be worked out by a person" })
  const far = await order({ region: "Volta" }); expect((await far.trip()).trouble).toMatch(hq.real ? /because/ : /outside the area/)
  const nameless = await order({ lines: [{ id: "a", variant: "variant_ama", pieces: 1, total: 5 }] }); expect((await nameless.trip()).trouble).toBeNull()
  far.made.shipping_address.province = "Greater Accra"; await trips.again(whole(), (await far.trip()).id, person); await work()
  expect(await far.trip()).toMatchObject({ state: "booked", trouble: null })
})

it("calls a trip off, and leaves what the carrier has", async () => {
  const o = await order(), { id } = await o.trip(); await trips.cancel(whole(), id, person); await work()
  // Before any round: a page that looks now must not read "booked" again, and the next round changes nothing.
  expect((await o.trip()).state).toBe("ended"); await follow()
  expect(await o.trip()).toMatchObject({ state: "ended", groups: [{ status: "cancelled", parcel: null }] }); expect(await o.now()).toMatchObject({ state: "ready" })
  await expect(trips.cancel(whole(), id, person)).rejects.toMatchObject({ words: "This trip is over" })
  const gone = await order(); await gone.say("handed_to_courier")
  await expect(trips.cancel(whole(), (await gone.trip()).id, person)).rejects.toMatchObject({ words: "The carrier has the goods already" })
  // The carrier got it, and we haven't heard yet.
  const race = await order(); await hq.event(await race.record(), (await race.trip()).groups[0]!.id, "handed_to_courier", at()); await trips.cancel(whole(), (await race.trip()).id, person); await work(); await follow()
  expect(await race.now()).toMatchObject({ state: "sent" }); expect(await race.trip()).toMatchObject({ state: "booked" })
})

it("calls it off by itself when the part is cancelled, and warns when only some of it is", async () => {
  const o = await order(); await parts.cancel(whole(), o.part, person); await work(); await follow()
  expect(await o.now()).toMatchObject({ state: "cancelled" }); expect(await o.trip()).toMatchObject({ state: "ended", groups: [{ status: "cancelled" }] })
  const some = await order(); await parts.cancel(whole(), some.part, person, { lines: [{ line: some.line("a"), pieces: 1 }] }); await work()
  expect((await some.trip()).trouble).toContain("cancelled or sent by hand")
  await trips.cancel(whole(), (await some.trip()).id, person); await work(); await follow(); await trips.book(whole(), some.part, person); await work()
  expect(await some.trip()).toMatchObject({ state: "booked", groups: [{ lines: [{ pieces: 2 }] }] })
})

it("books goods that the customer collects as such, and hears that they were collected", async () => {
  const o = await order({ delivery: "Pick up at Ama's" }); expect(await o.trip()).toMatchObject({ pickup: true, charged: 0, state: "booked" })
  await o.say("ready_for_collection"); expect(await o.now()).toMatchObject({ state: "ready" })
  await o.say("collected"); expect(await o.now()).toMatchObject({ state: "delivered" })
})

it("books nothing for a seller who sends alone, for our own companies, or while it is switched off", async () => {
  await trips.setCarrier(whole(), ama.id, person, null)
  const alone = await order(); expect(await alone.all()).toEqual([]); await expect(trips.book(whole(), alone.part, person)).rejects.toMatchObject({ words: "The seller sends these goods itself" })
  await trips.setCarrier(whole(), ama.id, person, "market"); process.env.DELIVERY_SECONDS = ""
  const off = await order(); expect(await off.all()).toEqual([]); await expect(trips.book(whole(), off.part, person)).rejects.toMatchObject({ status: 409 })
  process.env.DELIVERY_SECONDS = "300"
  await registry.name(market.business, { system: "erpnext", kind: "company", theirs: "Market Ltd" }, by)
  await expect(trips.setCarrier(whole(), market.own, person, "market")).rejects.toMatchObject({ words: "ERPNext sends this company's goods already" })
  await expect(trips.setCarrier({ business: ama.business, store: market.id }, ama.id, person, null)).rejects.toMatchObject({ status: 404 })
})

it("keeps each seller's options and trips to that seller and the store", async () => {
  const o = await order(), { id } = await o.trip()
  expect((await trips.list(of(ama), { view: "all", page: 1, part: o.part })).trips).toHaveLength(1); expect((await trips.list(of(kofi), { view: "all", page: 1, part: o.part })).trips).toEqual([])
  for (const go of [() => trips.cancel(of(kofi), id, person), () => trips.again(of(kofi), id, person), () => trips.book(of(kofi), o.part, person)]) await expect(go()).rejects.toMatchObject({ status: 404 })
  const x = { name: "Rider in Accra", description: null, way: "next-day" as const, country: "GH", regions: ["Greater Accra"], currency: "GHS", price: 1500, freeFrom: null, before: null, off: [], live: true }
  const mine = await options.save(of(ama), null, ama.id, person, x)
  expect(mine).toMatchObject({ ...x, place: ama.id, state: "asked" }); expect((await options.list(of(kofi))).options).toEqual([]); expect((await options.list(whole(), ama.id)).options).toHaveLength(1)
  await expect(options.save(of(kofi), mine.id, ama.id, person, x)).rejects.toMatchObject({ status: 404 }); await expect(options.save(of(kofi), mine.id, kofi.id, person, x)).rejects.toMatchObject({ status: 404 })
  await expect(options.save({ ...of(ama), place: kofi.id }, null, ama.id, person, x)).rejects.toMatchObject({ status: 404 })
  // Postgres holds it too, whatever our code asks.
  for (const table of ["options", "carriers", "trips", "groups"]) expect((await db.within(of(kofi), "delivery", (tx) => tx.query(`select * from delivery.${table} where place = $1`, [ama.id])))).toEqual([])
  await expect(db.within(of(kofi), "delivery", (tx) => tx.query("insert into delivery.carriers (place, business, host, store, channel) values ($1, $2, $3, $4, 'x')", [ama.id, ama.business, ama.host, ama.store]))).rejects.toThrow("row-level security")
  await expect(db.as("delivery", (tx) => tx.query("delete from delivery.trips"))).rejects.toThrow("permission denied")
})

it("takes only options that the shop can show truthfully", async () => {
  const x = { name: "Next day", description: null, way: "next-day" as const, country: "GH", regions: [], currency: "GHS", price: 1500, freeFrom: null, before: null, off: [], live: true }, save = (more: object) => options.save(of(ama), null, ama.id, person, { ...x, ...more })
  for (const [more, words] of [[{ freeFrom: 20000 }, "several sellers"], [{ way: "pickup" }, "Pick up"], [{ name: "Pick up here" }, "Pick up"], [{ way: "rider" }, "price here is 0"], [{ name: "Paid to the rider" }, "may say so"], [{ way: "standard", before: "17:00" }, "the same or the next day"]] as const) await expect(save(more)).rejects.toMatchObject({ words: expect.stringContaining(words) })
  await expect(save({ way: "same-day", name: "Today", before: "12:30", off: ["sunday", "saturday"] })).resolves.toMatchObject({ before: "12:30", off: ["saturday", "sunday"] })
  await expect(save({ way: "rider", price: 0, name: "Delivery, paid to the rider" })).resolves.toMatchObject({ way: "rider" })
})

it("lets people do what they may at their place, and gives the dashboard the history once", async () => {
  const [boss, seller, helper] = [randomUUID(), randomUUID(), randomUUID()], rights = on.app.get(Rights, { strict: false })
  await rights.give(boss, { business: market.business }, { owner: true }, by, undefined, "Efua Boss"); await rights.give(seller, { place: ama.id }, { owner: true }, by, undefined, "Ama Seller"); await rights.give(helper, { place: ama.id }, { rights: ["orders.see"] }, by)
  const ask = (path: string, body: object, who: string | null = boss, key = BACKEND_KEY) => fetch(`${on.address}/delivery/${path}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json", ...(who ? { "x-person": who } : {}) }, body: JSON.stringify(body) })
  const store = { store: market.id }, place = { place: ama.id }, way = { id: null, place: ama.id, name: "Slow", description: null, way: "standard", country: "GH", regions: [], currency: "GHS", price: 150, freeFrom: null, live: true }
  for (const [path, body, who, status] of [["trips", { at: store, view: "open" }, null, 401], ["trips", { at: store, view: "open", more: 1 }, boss, 400], ["options/save", { at: place, ...way, price: 1.5 }, seller, 400], ["options/save", { at: place, ...way, way: "same-day", before: "25:00" }, seller, 400], ["options/save", { at: place, ...way }, seller, 200], ["options/save", { at: place, ...way }, helper, 403],
    ["trips", { at: place, view: "all" }, helper, 200], ["trips", { at: store, view: "all" }, helper, 404], ["trips", { at: { place: kofi.id }, view: "all" }, seller, 404], ["carriers/set", { at: store, place: ama.id, channel: null }, seller, 404], ["carriers/set", { at: store, place: ama.id, channel: "market" }, boss, 200]] as const)
    expect((await ask(path, body, who)).status, `${path} ${JSON.stringify(body)}`).toBe(status)
  const { trips: open } = await (await ask("trips", { at: store, view: "open" })).json() as { trips: unknown[] }; expect(open.length).toBeGreaterThan(0)
  const { lines } = await (await ask("history", {}, null)).json() as { lines: { id: string; who: string; words: string }[] }
  expect(lines.map((l) => l.words)).toContain("The Delivery Engine carries the goods of ama"); expect(lines.map((l) => l.who)).toEqual(expect.arrayContaining(["Esi", "Ama Seller", "Efua Boss"]))
  expect((await ask("history/taken", { ids: lines.map((l) => l.id) }, null)).status).toBe(204); expect((await (await ask("history", {}, null)).json() as { lines: [] }).lines).toEqual([])
})
