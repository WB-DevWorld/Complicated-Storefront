// What the engine makes in Medusa. With MEDUSA_TRIAL_URL and MEDUSA_TRIAL_KEY the same tests run against a real one.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { Engine, engineDone, engineRefused } from "../src/engine/index.js"
import { Database, Events } from "../src/platform/index.js"
import { type Admin, pretendAdmin } from "./medusa-admin.js"
import { startBackend } from "./start.js"
import { signed, signedText, signKey } from "../src/engine/kinds/core.js"

const real = process.env.MEDUSA_TRIAL_URL ? { url: process.env.MEDUSA_TRIAL_URL, key: process.env.MEDUSA_TRIAL_KEY! } : null
// The first example of RFC 8032, known to everybody.
const PAIR = { kty: "OKP", crv: "Ed25519", x: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo", d: "nWGxne_9WmC6hEr0kuwsxERJxWl7MmkZcDusAxyuf2A" }
let on: Awaited<ReturnType<typeof startBackend>>, db: Database, engine: Engine, events: Events, admin: Admin, heard: Record<string, any>[]
beforeAll(async () => {
  on = await startBackend(); db = on.app.get(Database); engine = on.app.get(Engine); events = on.app.get(Events); admin = await pretendAdmin(real)
  Object.assign(process.env, { MEDUSA_URL: admin.url, MEDUSA_ADMIN_KEY: admin.key })
  process.env.CORE_SIGN_KEY = JSON.stringify(PAIR)
  events.on(engineDone, "sales", "test-done", async (_, x) => { heard.push(x) })
  events.on(engineRefused, "sales", "test-refused", async (_, x) => { heard.push(x) })
})
beforeEach(() => { heard = []; admin.away = false; admin.cutAfter = null; admin.before = null })
afterAll(async () => { delete process.env.CORE_SIGN_KEY; await admin.stop(); await on.stop() })

const business = `biz_${randomUUID()}`, pay = { receiving: "ACCT_one", percent: 250, fixed: 50, currency: "GHS" }
const want = (kind: string, id: string, facts: object, about = "x") => db.as("sales", (tx) => engine.want(tx, { kind, id, business, facts, about }))
const work = async () => { await db.pool.query("update platform.jobs set run_after = now() where done_at is null"); while (await events.runOne()); }
const get = async (path: string) => (await fetch(`${admin.url}/admin/${path}`, { headers: { authorization: `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}` } })).json() as Promise<any>
const channelsOf = async (id: string) => (await get(`sales-channels?q=${id}&fields=id,name,metadata`)).sales_channels
const newStore = () => `sto_${randomUUID()}`

it("makes a store's channel, key and stock place, and says so with Medusa's numbers", async () => {
  const id = newStore()
  await want("channel", id, { name: "Blue Door", kind: "single", pay }, "begin"); await work()
  const [channel] = await channelsOf(id)
  expect(channel).toMatchObject({ name: "Blue Door", metadata: { core: { store: id, kind: "single", ...pay } } })
  expect(heard).toEqual([{ kind: "channel", id, business, about: "begin", medusa: channel.id, gave: {} }])
  expect(await engine.ours("channel", channel.id)).toEqual({ id, business }); expect(await engine.ours("channel", "sc_other")).toBeNull()
  await want("key", id, {}); await want("stock-place", id, { name: "Blue Door", country: "gh", city: "Kumasi" }); await work()
  const key = heard.find((h) => h.kind === "key")!
  expect(key.gave.token).toMatch(/^pk_/)
  const { api_keys: [stands] } = await get(`api-keys?title=${id}&fields=id,token,sales_channels.id`)
  expect(stands).toMatchObject({ id: key.medusa, token: key.gave.token, sales_channels: [{ id: channel.id }] })
  const { stock_locations: places } = await get(`stock-locations?q=${id}&fields=id,name,sales_channels.id`)
  expect(places).toMatchObject([{ id: heard.find((h) => h.kind === "stock-place")!.medusa, sales_channels: [{ id: channel.id }] }])
})

it("signs who gets the money, for this channel and in this version", async () => {
  const core = { store: "str_1", kind: "single", receiving: "ACCT_one", percent: 250, fixed: 50, currency: "GHS", returnTo: "https://shop.example/payment/return", label: "ama-shop" } as const, version = 1_798_000_000_000_000
  // Medusa tests the same example (test/paystack-core.test.ts there), so that both sides build one text.
  expect(signedText("sc_1", core, version)).toBe('["core-1","sc_1","str_1","single","ACCT_one",250,50,"GHS","https://shop.example/payment/return","ama-shop",1798000000000000]')
  expect(signed("sc_1", core, version, signKey()!)).toEqual({ ...core, version, signature: "BhkqJBqoqmlBp6gn-G29eVA-jkt0Ln89vMO4iOM1_KeS_PlK1KOHglQ1kxPQ7QWSjrLH-wlHhSncDVYTFXeLDw" })
  for (const wrong of ["x", "{}", JSON.stringify({ ...PAIR, d: undefined })]) expect(() => signKey({ CORE_SIGN_KEY: wrong })).toThrow("no private Ed25519 key")
  const id = newStore(), stands = async () => { const [c] = await channelsOf(id); return { channel: c.id as string, core: c.metadata.core } }
  const right = ({ channel, core: { signature, version, ...core } }: Awaited<ReturnType<typeof stands>>) => expect(signed(channel, core, version, signKey()!).signature).toBe(signature)
  await want("channel", id, { name: "Signed", kind: "single", pay }); await work(); const first = await stands(); right(first)
  await want("channel", id, { name: "Signed", kind: "single", pay: { ...pay, receiving: "ACCT_two" } }); await work(); const second = await stands(); right(second)
  expect(second.core.receiving).toBe("ACCT_two"); expect(second.core.version).toBeGreaterThan(first.core.version)
  // Cut off between the two writings: the next try signs the same channel.
  const cut = newStore(); admin.cutAfter = "POST /admin/sales-channels"; await want("channel", cut, { name: "Cut", kind: "single", pay }); await work(); admin.cutAfter = null
  expect((await channelsOf(cut))[0].metadata.core).not.toHaveProperty("signature"); await work(); expect((await channelsOf(cut))[0].metadata.core).toHaveProperty("signature")
})

it("makes nothing twice: asked again, by two workers, or cut off right after Medusa made it", async () => {
  const id = newStore(), facts = { name: "Twice", kind: "single", pay: null }
  await want("channel", id, facts); await want("channel", id, facts)
  await Promise.all([events.runOne(), events.runOne()]); await work()
  expect(await channelsOf(id)).toHaveLength(1)
  // Medusa made it, and its answer never came.
  const cut = newStore(); admin.cutAfter = "POST /admin/sales-channels"
  await want("channel", cut, facts); await work(); expect(heard.filter((h) => h.id === cut)).toEqual([])
  admin.cutAfter = null; await work()
  expect(await channelsOf(cut)).toHaveLength(1); expect(heard.filter((h) => h.id === cut)).toHaveLength(1)
  admin.cutAfter = "POST /admin/api-keys"; await want("key", cut, {}); await want("stock-place", cut, { name: "Cut", country: "gh", city: null }); await work()
  admin.cutAfter = null; await work()
  expect((await get(`api-keys?title=${cut}`)).api_keys).toHaveLength(1)
})

it("holds no connection of the database while Medusa thinks, and never works twice at one thing", async () => {
  const id = newStore(), answers = [] as (() => void)[], stuck = new Promise<void>((begun) => { admin.before = () => new Promise<void>((go) => { answers.push(go); begun() }) })
  await want("channel", id, { name: "First", kind: "single", pay: null }); await want("channel", id, { name: "Second", kind: "single", pay: null })
  const one = events.runOne(); await stuck; const two = events.runOne(); await new Promise((r) => setTimeout(r, 400))
  // The second one waits, and asked Medusa nothing.
  expect(answers).toHaveLength(1); expect((await db.pool.query("select count(*)::int n from pg_stat_activity where datname = current_database() and state like 'idle in transaction%'")).rows).toEqual([{ n: 0 }])
  admin.before = null; answers[0]!(); await Promise.all([one, two]); await work()
  expect((await channelsOf(id)).map((c: { name: string }) => c.name)).toEqual(["Second"]); expect((await db.pool.query("select 1 from engine.at_work")).rows).toEqual([])
})

it("goes on where a worker died, once its time is over and not before", async () => {
  const id = newStore(), dead = (until: string) => db.pool.query("insert into engine.at_work (kind, id, business, version, until) values ('channel', $1, $2, 1, now() + $3::interval) on conflict (kind, id) do update set until = excluded.until", [id, business, until])
  await dead("1 minute"); await want("channel", id, { name: "Left", kind: "single", pay: null }); await work(); expect(await channelsOf(id)).toEqual([])
  await dead("-1 second"); await work(); expect(await channelsOf(id)).toHaveLength(1)
}, 20_000)

it("brings a thing to its newest wish, takes payment away, and leaves what others wrote", async () => {
  const id = newStore()
  await want("channel", id, { name: "Old", kind: "single", pay }); await work()
  const [{ id: number }] = await channelsOf(id)
  await fetch(`${admin.url}/admin/sales-channels/${number}`, { method: "POST", headers: { authorization: `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}`, "content-type": "application/json" }, body: JSON.stringify({ metadata: { theirs: "stays" } }) })
  // The older wish waits for a retry while the newer one is done.
  await want("channel", id, { name: "Late", kind: "single", pay }); await want("channel", id, { name: "New", kind: "single", pay: null })
  await db.pool.query("update platform.jobs set run_after = now() + interval '1 hour' where done_at is null and said->'facts'->>'name' = 'Late'")
  while (await events.runOne()); await work()
  expect(await channelsOf(id)).toEqual([{ id: number, name: "New", metadata: { theirs: "stays", core: { store: id, kind: "single", version: expect.any(Number), signature: expect.any(String) } } }])
})

it("waits while Medusa is away or a first thing is missing, and says a refusal once", async () => {
  const id = newStore(); admin.away = true
  await want("key", id, {}); await want("channel", id, { name: "Away", kind: "marketplace", pay: null }); await work(); expect(heard).toEqual([])
  admin.away = false; await work(); await work(); expect(heard.map((h) => h.kind).sort()).toEqual(["channel", "key"])
  // A key that opens a second store's channel isn't given to anybody.
  const other = newStore(); await want("channel", other, { name: "Other", kind: "single", pay: null }); await work()
  const [{ id: foreign }] = await channelsOf(other), { api_keys: [key] } = await get(`api-keys?title=${id}`)
  await fetch(`${admin.url}/admin/api-keys/${key.id}/sales-channels`, { method: "POST", headers: { authorization: `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}`, "content-type": "application/json" }, body: JSON.stringify({ add: [foreign] }) })
  heard = []; await want("key", id, {}, "again"); await work()
  expect(heard).toEqual([{ kind: "key", id, business, about: "again", why: expect.stringContaining("another sales channel") }])
  await expect(want("channel", id, { name: "" })).rejects.toThrow(); await expect(want("nothing", id, {})).rejects.toThrow("no kind")
})

it("lets a thing wait without failing for what must be there first, also when that is made in the same moment", async () => {
  const id = newStore(), open = async () => (await db.pool.query("select 1 from platform.jobs where done_at is null and said->>'id' = $1", [id])).rows.length, waits = async () => (await db.pool.query("select wish->'facts' facts, needs from engine.waiting where id = $1", [id])).rows
  const place = (name: string) => ({ name, country: "gh", city: null }), last = () => heard.filter((h) => h.id === id).map((h) => h.kind)
  await want("stock-place", id, place("Old")); await work(); await want("stock-place", id, place("New")); await work()
  // No job stands open, so nobody is called, and the newest wish is kept.
  expect(await open()).toBe(0); expect(await waits()).toEqual([{ facts: place("New"), needs: [`channel ${id}`] }]); expect(last()).toEqual([])
  await want("channel", id, { name: "First", kind: "single", pay: null }); await work(); expect(last()).toEqual(["channel", "stock-place"]); expect(await waits()).toEqual([])
  expect((await get(`stock-locations?q=${id}&fields=id,name`)).stock_locations).toMatchObject([{ name: expect.stringContaining("New") }])
  // Made after one looked and before it wrote down that it waits.
  const same = newStore(); await want("stock-place", same, place("Same")); await want("channel", same, { name: "Same", kind: "single", pay: null })
  await Promise.all([events.runOne(), events.runOne()]); await work(); expect(heard.filter((h) => h.id === same).map((h) => h.kind)).toEqual(["channel", "stock-place"])
})

it("makes a seller's way of delivery in the store's own place, once, and changes it whole", async () => {
  const store = newStore(), place = `plc_${randomUUID()}`, [one, two] = [`dlo_${randomUUID()}`, `dlo_${randomUUID()}`]
  const facts = { store, place, name: "Next day", description: "Tomorrow", code: "ama-delivery-next-day", pickup: false, country: "gh", regions: ["Greater Accra", "Ashanti"], currency: "ghs", price: 12.5, freeFrom: 200, before: "17:00", off: ["sunday"], live: true }
  await want("channel", store, { name: "Ways", kind: "marketplace", pay: null }); await want("delivery-option", one!, facts); await work()
  // Neither the store's place nor the seller's goods are there yet.
  expect(heard.map((h) => h.kind)).toEqual(["channel"])
  await want("shipping-profile", place, {}); await work(); const profile = heard.find((h) => h.kind === "shipping-profile")!.medusa
  await want("stock-place", store, { name: "Ways", country: "gh", city: null }); await want("delivery-option", two!, { ...facts, name: "Slow", code: "ama-delivery-standard", regions: [], freeFrom: null })
  admin.cutAfter = "POST /admin/shipping-options"; await work(); admin.cutAfter = null; await work(); await want("delivery-option", one!, facts); await work()
  const from = heard.find((h) => h.kind === "stock-place")!.medusa, made = (id: string) => heard.findLast((h) => h.id === id)!.medusa
  const sets = async () => (await get(`stock-locations/${from}?fields=id,fulfillment_sets.id,fulfillment_sets.name,fulfillment_sets.service_zones.id,fulfillment_sets.service_zones.name,fulfillment_sets.service_zones.geo_zones.*`)).stock_location.fulfillment_sets
  const [set, ...others] = await sets(); expect(others).toEqual([]); expect(set.name).toBe(`${store} shipping`); expect(set.service_zones.map((z: any) => z.name).sort()).toEqual([one, two].sort())
  const zone = set.service_zones.find((z: any) => z.name === one); expect(zone.geo_zones.map((g: any) => g.province_code).sort()).toEqual(["Ashanti", "Greater Accra"])
  expect((await get(`shipping-options?service_zone_id=${zone.id}&fields=id`)).shipping_options).toEqual([{ id: made(one!) }])
  const told = async () => (await get(`shipping-options/${made(one!)}?fields=id,metadata`)).shipping_option.metadata
  expect(await told()).toEqual({ core: { place }, cetech_delivery: { order_by: "17:00", counted_from: "order", closed_weekdays: ["sunday"] } })
  await want("delivery-option", one!, { ...facts, name: "Dearer", regions: [], price: 20, freeFrom: null, before: null, off: [], live: false }); await work()
  const { shipping_option: now } = await get(`shipping-options/${made(one!)}?fields=id,name,shipping_profile_id,*type,*prices,*prices.price_rules,*rules`)
  expect(await told()).toEqual({ core: { place }, cetech_delivery: { order_by: null, counted_from: "order", closed_weekdays: [] } })
  expect(now).toMatchObject({ name: "Dearer", shipping_profile_id: profile, type: { label: "Dearer", code: "ama-delivery-next-day" } }); expect(now.prices.map((p: any) => p.amount)).toEqual([20])
  expect(now.rules.find((r: any) => r.attribute === "enabled_in_store").value).toBe("false"); expect((await sets())[0].service_zones.find((z: any) => z.name === one).geo_zones).toMatchObject([{ type: "country" }])
})
