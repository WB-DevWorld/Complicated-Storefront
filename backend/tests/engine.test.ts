// What the engine makes in Medusa. With MEDUSA_TRIAL_URL and MEDUSA_TRIAL_KEY the same tests run against a real one.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { Engine, engineDone, engineRefused } from "../src/engine/index.js"
import { Database, Events } from "../src/platform/index.js"
import { type Admin, pretendAdmin } from "./medusa-admin.js"
import { startBackend } from "./start.js"

const real = process.env.MEDUSA_TRIAL_URL ? { url: process.env.MEDUSA_TRIAL_URL, key: process.env.MEDUSA_TRIAL_KEY! } : null
let on: Awaited<ReturnType<typeof startBackend>>, db: Database, engine: Engine, events: Events, admin: Admin, heard: Record<string, any>[]
beforeAll(async () => {
  on = await startBackend(); db = on.app.get(Database); engine = on.app.get(Engine); events = on.app.get(Events); admin = await pretendAdmin(real)
  Object.assign(process.env, { MEDUSA_URL: admin.url, MEDUSA_ADMIN_KEY: admin.key })
  events.on(engineDone, "sales", "test-done", async (_, x) => { heard.push(x) })
  events.on(engineRefused, "sales", "test-refused", async (_, x) => { heard.push(x) })
})
beforeEach(() => { heard = []; admin.away = false; admin.cutAfter = null })
afterAll(async () => { await admin.stop(); await on.stop() })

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

it("brings a thing to its newest wish, takes payment away, and leaves what others wrote", async () => {
  const id = newStore()
  await want("channel", id, { name: "Old", kind: "single", pay }); await work()
  const [{ id: number }] = await channelsOf(id)
  await fetch(`${admin.url}/admin/sales-channels/${number}`, { method: "POST", headers: { authorization: `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}`, "content-type": "application/json" }, body: JSON.stringify({ metadata: { theirs: "stays" } }) })
  // The older wish waits for a retry while the newer one is done.
  await want("channel", id, { name: "Late", kind: "single", pay }); await want("channel", id, { name: "New", kind: "single", pay: null })
  await db.pool.query("update platform.jobs set run_after = now() + interval '1 hour' where done_at is null and said->'facts'->>'name' = 'Late'")
  while (await events.runOne()); await work()
  expect(await channelsOf(id)).toEqual([{ id: number, name: "New", metadata: { theirs: "stays", core: { store: id, kind: "single", label: "New" } } }])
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
