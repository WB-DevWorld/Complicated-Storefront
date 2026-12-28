// From an approved business to a store that sells, without us. With MEDUSA_TRIAL_URL and MEDUSA_TRIAL_KEY Medusa is a real one.
import { generateKeyPairSync, randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { type BusinessId, Database, Events, newBusinessId, Rounds } from "../src/platform/index.js"
import { Openings } from "../src/opening/index.js"
import { Plans } from "../src/plans/index.js"
import { ReceivingAccounts } from "../src/receiving/index.js"
import { Registry, Rights } from "../src/registry/index.js"
import { type Admin, pretendAdmin } from "./medusa-admin.js"
import { PAYSTACK_KEY, pretendPaystack } from "./paystack.js"
import { BACKEND_KEY, startBackend } from "./start.js"

const real = process.env.MEDUSA_TRIAL_URL ? { url: process.env.MEDUSA_TRIAL_URL, key: process.env.MEDUSA_TRIAL_KEY! } : null, run = Date.now().toString(36)
let on: Awaited<ReturnType<typeof startBackend>>, pay: Awaited<ReturnType<typeof pretendPaystack>>, db: Database, registry: Registry, accounts: ReceivingAccounts, plans: Plans, admin: Admin, plan: string
const by = "test", boss = "00000000-0000-4000-8000-000000000001", limits = { products: null, people: null, domains: null }
beforeAll(async () => {
  pay = await pretendPaystack(); admin = await pretendAdmin(real); on = await startBackend(); db = on.app.get(Database); registry = on.app.get(Registry); accounts = on.app.get(ReceivingAccounts); plans = on.app.get(Plans)
  Object.assign(process.env, { OWNER_PERSON_ID: boss, RECEIVING_KEY: PAYSTACK_KEY, RECEIVING_URL: pay.url, MEDUSA_URL: admin.url, MEDUSA_ADMIN_KEY: admin.key })
  plan = await offer({})
})
beforeEach(() => { admin.away = false; admin.cutAfter = null; delete process.env.OPENING_STORES })
afterAll(async () => { for (const k of ["OWNER_PERSON_ID", "RECEIVING_KEY", "RECEIVING_URL", "OPENING_STORES"]) delete process.env[k]; await on.stop(); await pay.stop(); await admin.stop() })

const offer = async (x: object) => { const p = await plans.make({ name: "Try", words: "", by, terms: { currency: "GHS", price: 0, percent: 250, fixed: 50, trialDays: 0, introMonths: 0, introPrice: 0, marketplace: false, limits, ...x } }); await plans.change(p.id, { offered: true, by }); return p.id }
const post = (what: string, body: object, key = BACKEND_KEY, person = boss) => fetch(`${on.address}/opening/${what}`, { method: "POST", headers: { "x-person": person, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object, person = boss) => { const a = await post(what, body, BACKEND_KEY, person); return { status: a.status, body: JSON.parse(await a.text()) } }
const work = async () => { const e = on.app.get(Events); for (let i = 0; i < 3; i++) { await db.pool.query("update platform.jobs set run_after = now() where done_at is null"); while (await e.runOne()); } }
const get = async (path: string) => (await fetch(`${admin.url}/admin/${path}`, { headers: { authorization: `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}` } })).json() as Promise<any>
const core = async (store: string) => (await get(`sales-channels?q=${store}&fields=id,name,metadata`)).sales_channels.map((c: any) => c.metadata.core)
const trader = async () => (await registry.makeBusiness({ name: "Ama Clay Works", country: "GH", by })).id
let n = 0
const name = () => `${run}-${++n}`
const account = async (business: BusinessId, nameThere = "AMA CLAY WORKS", currency = "GHS") => { const number = `02440${String(++n).padStart(5, "0")}`; pay.state.names.set(number, nameThere); return (await accounts.add(business, { currency, bank: "230100", account: number, nameThere, by })).id }
const begin = async (business: BusinessId, x: object = {}, person = boss) => (await ask("begin", { business, key: name(), name: "Ama's Clay", kind: "single", plan, ...x }, person))

it("answers only the dashboard", async () => { for (const what of ["business", "find", "free", "begin", "state", "connection", "again", "open", "pause", "stuck", "waiting"]) expect((await post(what, {}, "wrong")).status, what).toBe(401) })

it("knows a brand of the dashboard as one business, and follows its status", async () => {
  const brand = String(Date.now() % 1e9), x = { brand, name: "Ama Clay", legalName: null, country: "GH", status: "active", by, openers: [] }
  expect((await ask("business", { ...x, status: "suspended" })).status).toBe(409)
  const both = await Promise.all([ask("business", x), ask("business", x)]), { business } = both[0]!.body; expect(both[1]!.body).toEqual({ business })
  const key = name(), { store, place } = (await begin(business, { key })).body
  expect((await ask("find", { business, key })).body).toEqual({ store: { id: store, place } }); expect((await ask("find", { business: await trader(), key })).body).toEqual({ store: null })
  expect((await ask("business", { ...x, name: "Ama's Clay", legalName: "Ama Clay Ltd", status: "suspended" })).body).toEqual({ business }); expect(await registry.business(business)).toMatchObject({ name: "Ama's Clay", legalName: "Ama Clay Ltd", status: "suspended" })
  expect((await begin(business)).status).toBe(409); await ask("business", x); expect((await begin(business)).status).toBe(200)
})

it("lets only those open a store whom the business named, and makes them its owners", async () => {
  const rights = on.app.get(Rights), [ama, efua] = [randomUUID(), randomUUID()], x = { brand: String((Date.now() + 1) % 1e9), name: "Ama Clay", legalName: null, country: "GH", status: "active", by }, { business } = (await ask("business", { ...x, openers: [ama, efua] })).body
  const key = name(), { store } = (await begin(business, { key }, ama)).body, mine = async (p: string) => (await rights.mine(p)).map((m) => [m.store, m.owner]); expect(await mine(ama)).toEqual([[store, true]])
  // Asking again, or by another person, gives nobody anything. A second store of the business is its opener's only.
  await begin(business, { key }, efua); expect(await mine(efua)).toEqual([]); const second = (await begin(business, {}, efua)).body.store; expect(await mine(efua)).toEqual([[second, true]]); expect(await mine(ama)).toEqual([[store, true]])
  expect(await rights.may(ama, "sellers.decide", { store })).toBe(true); expect(await rights.may(ama, "sellers.decide", { store: second })).toBe(false)
  // The platform's owner reaches every store anyway.
  const third = (await begin(business)).body.store; expect(await rights.people({ store: third })).toEqual([])
  // Whoever is no longer named opens no more, keeps what they own, and hears the same as about a business that isn't there.
  await ask("business", { ...x, openers: [efua] }); const gone = await begin(business, {}, ama); expect(gone.status).toBe(404); expect(await begin(newBusinessId(), {}, ama)).toEqual(gone); expect(await begin(business, { key }, randomUUID())).toEqual(gone); expect(await begin(await trader(), {}, efua)).toEqual(gone); expect(await mine(ama)).toEqual([[store, true]])
})

it("stays the same store when the dashboard sends its whole list of brands and shops", async () => {
  const id = Date.now() % 1e9, key = name(), { business } = (await ask("business", { brand: String(id), name: "Ama Clay", legalName: null, country: "GH", status: "active", by, openers: [] })).body, { store } = (await begin(business, { key })).body; await work()
  const channel = (await ask("connection", { store })).body.connection.channel, status = async () => (await registry.store(store))!.status
  const list = async (shop: object, brand: object = {}) => (await fetch(`${on.address}/registry/listed`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json" }, body: JSON.stringify({ brands: [{ id, name: "Ama Clay", legalName: null, country: "GH", status: "active", ...brand }], shops: [{ id, key, name: "Ama's Clay", brand: id, status: "preparing", found: false, channel, ...shop }] }) })).json()
  expect(await list({})).toEqual({ left: [] }); expect((await ask("find", { business, key })).body).toMatchObject({ store: { id: store } })
  expect(await registry.known({ system: "dashboard", kind: "shop", theirs: String(id) })).toMatchObject({ business, store }); expect(await registry.known({ system: "medusa", kind: "sales_channel", theirs: channel })).toMatchObject({ business, store })
  expect(await list({ status: "open" })).toEqual({ left: [] }); expect(await status()).toBe("open"); expect(await list({ status: "paused" })).toEqual({ left: [] }); expect(await status()).toBe("paused")
})

it("takes a business from nothing to a store where customers can pay, and tells Medusa who is paid", async () => {
  const business = await trader(), key = name(), begun = await begin(business, { key, city: "Kumasi" }), of = { business, store: begun.body.store }
  expect(begun.status).toBe(200); expect((await ask("state", of)).body).toMatchObject({ status: "preparing", made: { channel: false, key: false, stockPlace: false }, missing: ["account"], ready: false, pays: false })
  expect((await ask("connection", { store: of.store })).body).toEqual({ connection: null }); await work()
  expect(await core(of.store)).toEqual([{ store: of.store, kind: "single", label: (await registry.store(of.store))!.key }]); expect((await ask("state", of)).body).toMatchObject({ made: { channel: true, key: true, stockPlace: true }, stuck: false, ready: false })
  const { connection } = (await ask("connection", { store: of.store })).body; expect(connection).toEqual({ token: expect.stringMatching(/^pk_/), channel: await registry.nameOf(of.store, "medusa", "sales_channel") })
  expect((await get(`stock-locations?q=${of.store}&fields=id,name,address.country_code,address.city`)).stock_locations).toHaveLength(1)
  // No account, no opening, and a plain reason.
  expect(await ask("open", { store: of.store, address: "https://blue.shops.test" })).toEqual({ status: 409, body: { error: expect.stringContaining("where your money goes") } })
  const first = await account(business); await accounts.choose(business, begun.body.place, { account: first, by }); await work()
  // Not open yet, so nobody can pay yet.
  expect((await ask("state", of)).body).toMatchObject({ ready: true, missing: [], pays: false }); expect((await core(of.store))[0].receiving).toBeUndefined()
  for (const address of ["http://blue.shops.test", "https://blue.shops.test/", "https://blue.shops.test?to=x", "javascript:alert(1)"]) expect((await ask("open", { store: of.store, address })).status, address).toBe(400)
  expect((await ask("open", { store: of.store, address: "https://blue.shops.test" })).body).toEqual({ status: "open" }); await work()
  const code = async () => { const a = await accounts.accountFor(begun.body.place); return "code" in a ? a.code : a.why }
  expect(await core(of.store)).toEqual([{ store: of.store, kind: "single", label: (await registry.store(of.store))!.key, returnTo: "https://blue.shops.test/payment/return", receiving: await code(), percent: 250, fixed: 50, currency: "GHS" }]); expect((await ask("state", of)).body.pays).toBe(true)
  // Another plan, another account after its days, a pause and a suspension all reach Medusa.
  await plans.choose(business, of.store, { plan: await offer({ percent: 100, fixed: 0 }), by }); await work(); expect((await core(of.store))[0]).toMatchObject({ percent: 100, fixed: 0 })
  const was = await code(); await accounts.choose(business, begun.body.place, { account: await account(business), by }); await work(); expect((await core(of.store))[0].receiving).toBe(was)
  await db.pool.query("update receiving.choices set counts_from = counts_from - interval '3 days' where place = $1", [begun.body.place]); await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("receiving"); await work()
  expect(await code()).not.toBe(was); expect((await core(of.store))[0].receiving).toBe(await code())
  await ask("pause", { store: of.store }); await work(); expect((await core(of.store))[0].receiving).toBeUndefined(); expect((await ask("open", { store: of.store, address: "https://blue.shops.test" })).status).toBe(200); await work(); expect((await core(of.store))[0].receiving).toBe(await code())
  // Who is paying at this moment still finds the way back.
  await registry.changeBusiness(business, { status: "suspended", by }); await work(); expect(await core(of.store)).toEqual([{ store: of.store, kind: "single", label: (await registry.store(of.store))!.key, returnTo: "https://blue.shops.test/payment/return" }])
})

it("makes one store when asked twice at once, keeps names apart, and stops at the most", async () => {
  const business = await trader(), key = name(), both = await Promise.all([begin(business, { key }), begin(business, { key })])
  expect(both[0]!.body).toEqual(both[1]!.body); await work(); expect(await core(both[0]!.body.store)).toHaveLength(1)
  const other = await trader(); expect((await begin(other, { key })).status).toBe(409); expect((await ask("free", { key })).body).toEqual({ free: false }); expect((await ask("free", { key: name() })).body).toEqual({ free: true })
  for (const no of ["admin", "www"]) expect((await begin(business, { key: no })).status, no).toBe(409)
  for (const no of ["-a", "a-", "a--b", "A", "a", "a.b", "a".repeat(41)]) expect((await begin(business, { key: no })).status, no).toBe(400)
  process.env.OPENING_STORES = "2"; const more = await Promise.all([begin(business), begin(business), begin(business)]); expect(more.map((m) => m.status).sort()).toEqual([200, 409, 409])
})

it("leaves nothing behind when the plan doesn't fit, and lets no stopped or foreign business in", async () => {
  const business = await trader(), key = name()
  expect((await begin(business, { key, kind: "marketplace" })).status).toBe(409); expect(await registry.storeByKey(key)).toBeNull()
  const { store } = (await begin(business, { key })).body, other = await trader()
  for (const what of ["state", "again"]) expect((await ask(what, { business: other, store })).status, what).toBe(404)
  expect(await db.within({ business: other }, "opening", (tx) => tx.query("select store from opening.openings"))).toEqual([])
  await registry.changeBusiness(other, { status: "suspended", by }); expect((await begin(other)).status).toBe(409)
})

it("says why customers can't pay: a look, another currency, a stopped account", async () => {
  // In Ghana the third can't happen: a plan with a fixed amount in foreign money can't be chosen there.
  const business = (await registry.makeBusiness({ name: "Ama Clay Works", country: "KE", by })).id, { store, place } = (await begin(business)).body, of = { business, store }, missing = async () => (await ask("state", of)).body.missing
  const strange = await account(business, "YAW STRANGER"); await accounts.choose(business, place, { account: strange, by }); expect(await missing()).toEqual(["look"])
  await accounts.setStatus(business, strange, { status: "usable", by }); expect(await missing()).toEqual([])
  await plans.choose(business, store, { plan: await offer({ currency: "USD" }), by }); expect(await missing()).toEqual(["currency"])
  await accounts.setStatus(business, strange, { status: "stopped", by }); expect(await missing()).toEqual(["stopped"])
})

it.skipIf(real)("tells us when Medusa refuses, and goes on where it stood when asked again", async () => {
  const business = await trader(), { store } = (await begin(business)).body, of = { business, store }, e = on.app.get(Events)
  // The channel is there, and its key opens another one too, by somebody's hand.
  admin.rows.api_keys!.push({ id: "apk_hand", token: "pk_hand", title: store, type: "publishable", revoked_at: null, sales_channels: [{ id: "sc_else" }] })
  const quiet = console.error; console.error = () => {}; await work(); console.error = quiet
  expect((await ask("state", of)).body).toMatchObject({ stuck: true, made: { channel: true, key: false, stockPlace: true } }); expect((await ask("stuck", {})).body.stores).toEqual([{ store, business, why: { key: expect.any(String) } }]); expect((await ask("waiting", {})).body.stores).toEqual([{ key: expect.any(String), business: expect.any(String), why: [expect.any(String)] }])
  admin.rows.api_keys = admin.rows.api_keys!.filter((k) => k.id !== "apk_hand"); await ask("again", of); await work(); while (await e.runOne());
  expect((await ask("state", of)).body).toMatchObject({ stuck: false, made: { key: true } })
  // Medusa away: everything waits and then goes on by itself.
  admin.away = true; const late = { business, store: (await begin(business)).body.store }; console.error = () => {}; await work(); console.error = quiet
  expect((await ask("state", late)).body).toMatchObject({ stuck: false, made: { channel: false } }); admin.away = false; await work(); expect((await ask("state", late)).body.made).toEqual({ channel: true, key: true, stockPlace: true })
})

it("writes every store to Medusa again, signed, once there is a key", async () => {
  const business = await trader(), { store } = (await begin(business)).body; await work(); expect((await core(store))[0]).not.toHaveProperty("signature")
  process.env.CORE_SIGN_KEY = JSON.stringify(generateKeyPairSync("ed25519").privateKey.export({ format: "jwk" }))
  try { expect(await on.app.get(Openings, { strict: false }).tellAll()).toBeGreaterThan(0); await work() } finally { delete process.env.CORE_SIGN_KEY }
  expect((await core(store))[0]).toMatchObject({ store, signature: expect.any(String), version: expect.any(Number) })
})
